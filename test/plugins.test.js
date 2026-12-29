const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server/createServer');
const { parseCalendar } = require('../server/ical');

const optional = ['discord', 'homeautomation', 'calendar', 'twitch', 'startgg', 'challonge', 'steamextras'];

async function start(t, { fetch: fake = async () => new Response('{}'), configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fmb-')) } = {}) {
	const server = createServer({ configDir, fetch: fake });
	await new Promise((resolve) => server.httpServer.listen(0, resolve));
	t.after(async () => {
		if (server.httpServer.listening) {
			await server.close();
		}
		fs.rmSync(configDir, { recursive: true, force: true });
	});
	const base = `http://127.0.0.1:${server.httpServer.address().port}`;
	let cookie = '';
	const request = async (url, body) => {
		const res = await fetch(base + url, { method: body ? 'POST' : 'GET', body: body && new URLSearchParams(body), headers: { cookie }, redirect: 'manual' });
		cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
		return res;
	};
	const login = () => request('/control/admin', { password: '123' });
	const toggle = (name, on) => request('/plugins', { name, enabled: on ? '1' : '0' });

	return { server, request, login, toggle, configDir };
}

const until = async (check) => {
	for (let i = 0; i < 100 && !check(); i += 1) {
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	assert.ok(check());
};

test('only admins manage plugins, and new integrations start switched off', async (t) => {
	const { request, login, toggle } = await start(t);

	assert.equal((await toggle('games', false)).status, 403);
	for (const name of optional) {
		assert.equal((await request(`/control/${name}`)).status, 404, name);
	}

	await login();
	for (const name of optional) {
		assert.match((await toggle(name, true)).headers.get('location'), /true/);
		const page = await request(`/control/${name}`);
		assert.equal(page.status, 200, name);
	}
	assert.equal((await request('/control/plugins')).status, 200);
	assert.match((await toggle('nonsense', true)).headers.get('location'), /false/);
});

test('disabling a plugin removes its pages, screen data and slides, and survives a restart', async (t) => {
	const { server, request, login, toggle, configDir } = await start(t);
	await login();
	await request('/games/score', { name: 'Sam', points: '3' });
	await request('/rotation/view', { view: 'leaderboard' });
	assert.equal(server.screen.currentMessage.view, 'leaderboard');

	await toggle('games', false);
	assert.equal((await request('/control/games')).status, 404);
	assert.equal((await request('/games/score', { name: 'A', points: '1' })).status, 404);
	assert.deepEqual(server.board.snapshot().leaderboard, []);
	assert.equal(server.board.snapshot().views.leaderboard, undefined);
	assert.equal(server.screen.currentMessage, null);
	assert.doesNotMatch(await (await request('/join')).text(), /control\/games/);

	await toggle('games', true);
	assert.equal(server.board.snapshot().leaderboard[0].name, 'Sam');
	assert.equal(server.screen.currentMessage.view, 'leaderboard');

	await toggle('games', false);
	await server.close();
	const again = createServer({ configDir });
	assert.equal(again.settings.plugins.games, false);
	await again.close();
});

test('a plugin waits for the plugin it needs', async (t) => {
	const { server, login, toggle, request } = await start(t);
	await login();
	await toggle('calendar', true);
	await toggle('event', false);
	assert.equal((await request('/control/calendar')).status, 404);
	await toggle('event', true);
	assert.equal((await request('/control/calendar')).status, 200);
	assert.equal(server.settings.plugins.calendar, true);
});

test('calendar times are read in their own time zone', () => {
	const events = parseCalendar(['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Quiz\\, round 1',
		'DTSTART;TZID=America/New_York:20270110T190000', 'DTEND:20270111T010000Z', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));

	assert.deepEqual(events, [{ title: 'Quiz, round 1', start: Date.UTC(2027, 0, 11, 0), end: Date.UTC(2027, 0, 11, 1) }]);
});

test('calendar events join the timetable', async (t) => {
	const stamp = (offset) => new Date(Date.now() + offset).toISOString().replace(/[-:]|\.\d+/g, '');
	const calendar = `BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Raffle\nDTSTART:${stamp(3_600_000)}\nEND:VEVENT\nEND:VCALENDAR`;
	const { server, request, login, toggle } = await start(t, { fetch: async () => new Response(calendar) });
	await login();
	await toggle('calendar', true);
	await request('/calendar/settings', { url: 'https://calendar.example/a.ics' });

	assert.equal(server.board.snapshot().timetable[0].title, 'Raffle');
	await toggle('calendar', false);
	assert.deepEqual(server.board.snapshot().timetable, []);
});

test('Discord obeys listed users only, never old messages, and posts without pings', async (t) => {
	let messages = [{ id: '1', content: '!announce old', author: { id: '11111' } }];
	const posted = [];
	const fake = async (url, options) => {
		if (options.method === 'POST') {
			posted.push(JSON.parse(options.body));
			return new Response(null, { status: 204 });
		}
		const after = Number(new URL(url).searchParams.get('after') ?? 0);
		return Response.json(messages.filter((m) => Number(m.id) > after).reverse());
	};
	const { server, request, login, toggle } = await start(t, { fetch: fake });
	await login();
	await toggle('discord', true);
	const save = () => request('/discord/settings', { webhook: 'https://discord.com/api/webhooks/1/abc', botToken: 'secret-token', channelId: '22222', admins: '11111' });
	await save();
	assert.equal(server.board.snapshot().announcement, null);

	messages.push({ id: '2', content: '!announce from a stranger', author: { id: '99999' } });
	messages.push({ id: '3', content: '!announce @everyone pizza', author: { id: '11111' } });
	await save();
	assert.equal(server.board.snapshot().announcement.text, '@everyone pizza');
	await until(() => posted.length === 1);
	assert.deepEqual(posted[0].allowed_mentions, { parse: [] });

	const page = await (await request('/control/discord')).text();
	assert.doesNotMatch(page, /secret-token|webhooks\/1\/abc/);
});

test('home automation hears about announcements only while enabled', async (t) => {
	const calls = [];
	const { request, login, toggle } = await start(t, { fetch: async (url, options) => {
		calls.push(JSON.parse(options.body));
		return new Response('ok');
	} });
	await login();
	await toggle('homeautomation', true);
	await request('/homeautomation/settings', { url: 'http://ha.local/api/webhook/x' });
	await request('/event/announce', { text: 'Food' });
	await until(() => calls.length === 1);
	assert.deepEqual(calls[0], { event: 'announcement', text: 'Food' });

	await toggle('homeautomation', false);
	await request('/event/announce', { text: 'More' });
	assert.equal(calls.length, 1);
});

test('start.gg, Challonge, Twitch and Steam extras reach the screen', async (t) => {
	const fake = async (url) => {
		if (url.includes('start.gg')) {
			return Response.json({ data: { event: { name: 'Doubles', tournament: { name: 'LAN' }, sets: { nodes: [
				{ fullRoundText: 'Grand Final', round: 2, winnerId: 7, slots: [{ entrant: { id: 7, name: 'Red' }, standing: { stats: { score: { value: 2 } } } }, { entrant: null }] }
			] } } } });
		}
		if (url.includes('challonge')) {
			return Response.json({ tournament: { name: 'Cup', participants: [{ participant: { id: 1, name: 'Ann' } }, { participant: { id: 2, display_name: 'Bo' } }],
				matches: [{ match: { round: 1, player1_id: 1, player2_id: 2, winner_id: 2, scores_csv: '1-3' } }] } });
		}
		if (url.includes('memberslistxml')) {
			return new Response('<groupDetails><groupName>G</groupName></groupDetails><steamID64>76561190000000001</steamID64><steamID64>76561190000000002</steamID64>');
		}
		if (url.includes('/rss/')) {
			return new Response('<item><title><![CDATA[Next LAN]]></title><pubDate>Sat, 09 Jan 2027 10:00:00 +0000</pubDate></item>');
		}
		if (url.includes('GetOwnedGames')) {
			return Response.json({ response: { games: [{ name: 'Portal 2' }] } });
		}
		return Response.json({ response: { players: [] } });
	};
	const { server, request, login, toggle } = await start(t, { fetch: fake });
	const ok = async (response) => assert.match((await response).headers.get('location'), /success=true/);
	await login();
	for (const name of ['startgg', 'challonge', 'twitch', 'steamextras']) {
		await toggle(name, true);
	}

	await ok(request('/startgg/settings', { token: 't', event: 'https://www.start.gg/tournament/lan/event/doubles' }));
	await ok(request('/challonge/settings', { apiKey: 'k', tournament: 'https://challonge.com/cup' }));
	await ok(request('/twitch/settings', { channel: 'somebody' }));
	await ok(request('/steam/settings', { group: 'crew', apiKey: 'a'.repeat(32) }));
	await ok(request('/steamextras/games', {}));
	await ok(request('/steamextras/news', {}));

	const data = server.board.snapshot();
	assert.deepEqual(data.startgg.rounds[0].matches[0], { teams: ['Red', null], scores: [2, null], winner: 0 });
	assert.deepEqual(data.challonge.rounds[0].matches[0], { teams: ['Ann', 'Bo'], scores: ['1', '3'], winner: 1 });
	assert.equal(data.twitch, 'somebody');
	assert.deepEqual(data.steamgames, { checked: 2, games: [{ name: 'Portal 2', count: 2 }] });
	assert.equal(data.steamnews[0].title, 'Next LAN');
});
