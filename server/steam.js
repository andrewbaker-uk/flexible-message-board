// Reads a Steam group and what its members are playing.
// The member list comes from the group's public XML page, which Valve describes as deprecated
// but offers no replacement for. Player details come from the Steam Web API and need a key.
const community = 'https://steamcommunity.com';
const playersUrl = 'https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/';
const maxMembers = 500;

// Accepts a group's address, its name from the address, or its numeric ID. Returns a path, or null.
function groupPath(input) {
	const value = String(input ?? '').trim().replace(/^https?:\/\/(www\.)?steamcommunity\.com\//i, '').replace(/\/+$/, '');
	const match = value.match(/^(?:(groups|gid)\/)?([A-Za-z0-9_-]{2,64})$/);

	if (!match) {
		return null;
	}

	return `${match[1] ?? (/^\d{17,}$/.test(match[2]) ? 'gid' : 'groups')}/${match[2]}`;
}

function tag(xml, name) {
	const match = xml.match(new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${name}>`));

	return (match?.[1] ?? match?.[2] ?? '').trim();
}

function parseGroup(xml) {
	const details = xml.match(/<groupDetails>[\s\S]*?<\/groupDetails>/)?.[0];

	if (!details) {
		return null;
	}

	const avatar = tag(details, 'avatarFull');

	return {
		name: tag(details, 'groupName'),
		avatar: avatar.startsWith('https://') ? avatar : '',
		memberCount: Number(tag(details, 'memberCount')) || 0,
		online: Number(tag(details, 'membersOnline')) || 0,
		inGame: Number(tag(details, 'membersInGame')) || 0,
		ids: [...xml.matchAll(/<steamID64>(\d{17})<\/steamID64>/g)].map((match) => match[1])
	};
}

async function get(fetch, url, what) {
	const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });

	// The address can hold the API key, so it is never part of the error.
	if (!response.ok) {
		throw new Error(`${what} answered with error ${response.status}.`);
	}

	return response;
}

// Games in progress, most popular first. Only profiles that are public report a game.
function groupByGame(players) {
	const games = new Map();

	for (const player of players) {
		if (player.gameextrainfo) {
			games.set(player.gameextrainfo, [...(games.get(player.gameextrainfo) ?? []), player.personaname]);
		}
	}

	return [...games]
		.map(([name, names]) => ({ name, players: names.sort((a, b) => a.localeCompare(b)) }))
		.sort((a, b) => b.players.length - a.players.length || a.name.localeCompare(b.name));
}

async function fetchMembers(path, fetch = globalThis.fetch) {
	const xml = await (await get(fetch, `${community}/${path}/memberslistxml/?xml=1`, 'Steam Community')).text();

	return parseGroup(xml)?.ids ?? [];
}

async function fetchGroup(path, apiKey, fetch = globalThis.fetch) {
	const xml = await (await get(fetch, `${community}/${path}/memberslistxml/?xml=1`, 'Steam Community')).text();
	const parsed = parseGroup(xml);

	if (!parsed) {
		throw new Error('Steam didn\'t return that group. Check the address, and that the group is public.');
	}

	const { ids, ...group } = parsed;
	const players = [];

	if (apiKey) {
		for (let start = 0; start < Math.min(ids.length, maxMembers); start += 100) {
			const query = new URLSearchParams({ key: apiKey, steamids: ids.slice(start, start + 100).join(',') });
			const body = await (await get(fetch, `${playersUrl}?${query}`, 'The Steam Web API')).json();
			players.push(...body.response.players);
		}
	}

	return { ...group, url: `${community}/${path}`, games: groupByGame(players), hasPlayers: Boolean(apiKey) };
}

module.exports = { fetchGroup, fetchMembers, groupPath, parseGroup, tag };
