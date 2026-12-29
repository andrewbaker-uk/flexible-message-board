const { integration, request } = require('../integration');
const { fetchMembers, tag } = require('../steam');

const ownedUrl = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/';
// One request is needed for each member, so only this many are checked.
const maxChecked = 100;

function register(ctx, router) {
	const { board, settings } = ctx;
	const key = () => process.env.STEAM_API_KEY || settings.steam?.apiKey;

	async function findCommonGames() {
		const group = settings.steam?.group;

		if (!group || !key()) {
			throw new Error('Set up the group and Web API key on the Steam page first.');
		}

		const ids = (await fetchMembers(group, ctx.fetch)).slice(0, maxChecked);
		const owners = new Map();
		let visible = 0;

		// Ten at a time, to be gentle with Steam.
		for (let start = 0; start < ids.length; start += 10) {
			await Promise.all(ids.slice(start, start + 10).map(async (steamid) => {
				const query = new URLSearchParams({ key: key(), steamid, include_appinfo: '1', include_played_free_games: '1' });
				const body = await (await request(ctx.fetch, `${ownedUrl}?${query}`, 'The Steam Web API')).json();
				const games = body.response?.games;

				if (games?.length) {
					visible += 1;
					games.forEach((game) => owners.set(game.name, (owners.get(game.name) ?? 0) + 1));
				}
			}));
		}

		board.data.steamgames = {
			checked: visible,
			games: [...owners]
				.map(([name, count]) => ({ name, count }))
				.filter((game) => game.name && game.count > 1)
				.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
				.slice(0, 10)
		};
		board.update();
	}

	async function readNews() {
		const group = settings.steam?.group;

		if (!group) {
			return false;
		}

		const xml = await (await request(ctx.fetch, `https://steamcommunity.com/${group}/rss/`, 'Steam Community')).text();
		board.data.steamnews = [...xml.matchAll(/<item>[\s\S]*?<\/item>/g)].slice(0, 5).map(([item]) => ({
			title: tag(item, 'title').slice(0, 120),
			date: Date.parse(tag(item, 'pubDate')) || 0
		}));
		board.update();
	}

	integration(ctx, router, {
		name: 'steamextras',
		title: 'Steam extras',
		intro: 'Uses the group and key from the Steam page. It finds the games most members own, and shows the group\'s latest announcements. Only public game libraries are counted.',
		actions: {
			games: { label: 'Find common games', run: findCommonGames },
			news: { label: 'Refresh announcements', run: readNews }
		},
		status: () => [
			...(board.data.steamgames?.games ?? []).map((game) => `${game.name}: ${game.count} of ${board.data.steamgames.checked}`),
			...(board.data.steamnews ?? []).map((item) => `Announcement: ${item.title}`)
		],
		every: 15 * 60 * 1000,
		run: readNews
	});
}

module.exports = {
	name: 'steamextras',
	title: 'Steam extras',
	description: 'Games your group has in common, and group announcements.',
	defaultEnabled: false,
	requires: ['steam'],
	adminOnly: true,
	views: { steamextrasgames: 'Steam: games in common', steamextrasnews: 'Steam: announcements' },
	register,
	snapshot: (data) => ({ steamgames: data.steamgames ?? null, steamnews: data.steamnews ?? [] }),
	onToggle: (ctx) => ctx.board.update()
};
