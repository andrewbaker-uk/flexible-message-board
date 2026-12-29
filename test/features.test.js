const test = require('node:test');
const assert = require('node:assert/strict');
const dgram = require('node:dgram');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server/createServer');
const { createBracket, setWinner } = require('../server/bracket');
const { querySource } = require('../server/serverQuery');

async function start(t, options = {}) {
	const configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fmb-'));
	const server = createServer({ configDir, ...options });
	server.setPluginEnabled('shoutout', true);
	await new Promise((resolve) => server.httpServer.listen(0, resolve));
	t.after(async () => {
		await server.close();
		fs.rmSync(configDir, { recursive: true, force: true });
	});

	const base = `http://127.0.0.1:${server.httpServer.address().port}`;
	const client = () => {
		let cookie = '';
		return async (url, body) => {
			const res = await fetch(base + url, {
				method: body ? 'POST' : 'GET',
				body: body && (body instanceof FormData ? body : new URLSearchParams(body)),
				headers: { cookie },
				redirect: 'manual'
			});
			cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
			return res;
		};
	};
	const admin = client();
	await admin('/control/admin', { password: '123' });

	return { server, admin, guest: client(), configDir, data: server.board.data, base };
}

const ok = async (response) => assert.match((await response).headers.get('location') ?? '', /success=true/);

test('every page renders with content, for guests and admins', async (t) => {
	const { admin, guest, data } = await start(t);
	const soon = String(Date.now() + 3_600_000);

	await ok(admin('/event/timer', { label: 'Final', minutes: '5' }));
	await ok(admin('/event/schedule', { at: soon, content: 'Food', delay: '10' }));
	await ok(admin('/event/timetable', { title: 'Quiz', start: soon, end: String(Number(soon) + 1000) }));
	await ok(admin('/event/qr', { url: 'http://192.168.0.2:1337/join', show: '1' }));
	await ok(admin('/event/announce', { text: 'Car lights on' }));
	await ok(admin('/games/bracket', { teams: 'A\nB\nC' }));
	await ok(admin('/games/score', { name: 'A', points: '3' }));
	await ok(guest('/games/lfg', { player: 'Sam', game: 'L4D2' }));
	await ok(admin('/crowd/poll', { question: 'Pizza?', options: 'Yes\nNo' }));
	await ok(guest('/crowd/draw/join', { name: 'Sam' }));
	await ok(admin('/crowd/draw/run', { remove: '1' }));
	await ok(admin('/screens/pin', { name: 'kitchen', view: 'timetable' }));
	await ok(admin('/rotation/view', { view: 'leaderboard' }));

	for (const url of ['/', '/join', '/control/event', '/control/games', '/control/crowd', '/control/screens', '/control/slides', '/control/shoutout', '/control/youtube']) {
		assert.equal((await guest(url)).status, 200, url);
		assert.equal((await admin(url)).status, 200, url);
	}
	assert.match(data.qr.image, /^data:image\/png/);
	assert.equal(data.draw.result.winner, 'Sam');
	assert.deepEqual(data.draw.entrants, []);
});

test('new admin actions need a login', async (t) => {
	const { guest } = await start(t);

	for (const url of ['/event/timer', '/event/schedule', '/event/timetable', '/event/announce', '/event/qr',
		'/games/bracket', '/games/server', '/games/score', '/games/lfg/delete', '/crowd/poll', '/crowd/photo/approve',
		'/crowd/draw/run', '/screens/pin', '/screens/refresh', '/rotation/view', '/slides/order', '/slides/image',
		'/shoutout/moderate']) {
		assert.equal((await guest(url, { a: '1' })).status, 403, url);
	}
});

test('screen data leaves out unapproved content and addresses', async (t) => {
	const { server, guest, admin, data } = await start(t);
	const form = new FormData();
	form.set('image', new Blob([Buffer.from('89504e470d0a1a0a0000', 'hex')]), 'x.png');

	await ok(guest('/crowd/photo', form));
	await ok(admin('/crowd/poll', { question: 'Q', options: 'a\nb' }));
	await ok(guest('/crowd/vote', { poll: data.poll.id, option: '0' }));
	assert.match((await guest('/crowd/vote', { poll: data.poll.id, option: '1' })).headers.get('location'), /false/);

	assert.deepEqual(server.board.snapshot().photos, []);
	assert.doesNotMatch(JSON.stringify(server.board.snapshot()), /127\.0\.0\.1|voters/);

	await ok(admin('/crowd/photo/approve', { file: data.photos[0].file }));
	assert.equal(server.board.snapshot().photos.length, 1);
	assert.equal((await guest(`/uploads/${data.photos[0].file}`)).status, 200);
});

test('uploads that are not images are refused', async (t) => {
	const { guest, data } = await start(t);
	const form = new FormData();
	form.set('image', new Blob(['<script>alert(1)</script>']), 'x.png');

	assert.match((await guest('/crowd/photo', form)).headers.get('location'), /false/);
	assert.equal(data.photos.length, 0);
});

test('public forms are rate limited', async (t) => {
	const { guest } = await start(t);

	for (let i = 0; i < 5; i++) {
		await ok(guest('/games/lfg', { player: 'p', game: 'g' }));
	}
	assert.equal((await guest('/games/lfg', { player: 'p', game: 'g' })).status, 429);
});

test('moderated shoutouts wait for approval', async (t) => {
	const { guest, admin, data, server } = await start(t);
	const sent = [];
	const emit = server.io.emit.bind(server.io);
	server.io.emit = (name, payload) => (name === 'shoutout-new' && sent.push(payload.content), emit(name, payload));

	await admin('/plugins', { name: 'shoutout', enabled: '1' });
	await admin('/shoutout/settings', { shoutoutModeration: '1', shoutoutStripTags: '1' });
	await ok(guest('/shoutout', { content: 'hello' }));
	assert.deepEqual(sent, []);
	await ok(admin('/shoutout/moderate', { id: data.shoutoutQueue[0].id, approve: '1' }));
	assert.deepEqual(sent, ['hello']);
});

test('slides reorder and videos move up with votes', async (t) => {
	const { server, admin, guest } = await start(t);
	const { screen } = server;
	screen.addMessage({ type: 'slide', content: 'a', expire: 0, delay: 600 });
	screen.addMessage({ type: 'youtube', content: 'aaaaaaaaaaa' });
	screen.addMessage({ type: 'youtube', content: 'bbbbbbbbbbb' });
	const [a, first, second] = screen.messages;

	await ok(guest('/youtube/vote', { id: second.id }));
	assert.deepEqual(screen.messages, [a, second, first]);

	assert.equal((await admin('/slides/order', { ids: [first.id, a.id, second.id].join() })).status, 204);
	assert.deepEqual(screen.messages, [first, a, second]);
});

test('brackets handle byes and changed results', () => {
	const bracket = createBracket('Cup', ['A', 'B', 'C', 'D', 'E']);
	const final = bracket.rounds[2][0];

	assert.deepEqual(bracket.rounds.map((round) => round.length), [4, 2, 1]);
	assert.deepEqual(bracket.rounds[1][0].teams, ['A', 'B']);
	assert.equal(setWinner(bracket, 2, 0, 0), false);
	setWinner(bracket, 1, 0, 0);
	setWinner(bracket, 0, 3, 1);
	setWinner(bracket, 1, 1, 1);
	setWinner(bracket, 2, 0, 0);
	assert.deepEqual(final.teams, ['A', 'E']);

	setWinner(bracket, 1, 0, 1);
	assert.deepEqual(final.teams, ['B', 'E']);
	assert.equal(final.winner, null);
});

test('Source server queries answer the challenge', async (t) => {
	const fake = dgram.createSocket('udp4');
	const info = Buffer.concat([Buffer.from('ffffffff4911', 'hex'), Buffer.from('My server\0de_dust2\0csgo\0CS\0'), Buffer.from([0, 0, 7, 16])]);
	let requests = 0;
	fake.on('message', (message, from) => {
		requests += 1;
		fake.send(requests === 1 ? Buffer.from('ffffffff4101020304', 'hex') : info, from.port, from.address);
	});
	await new Promise((resolve) => fake.bind(0, '127.0.0.1', resolve));
	t.after(() => fake.close());

	assert.deepEqual(await querySource('127.0.0.1', fake.address().port),
		{ online: true, map: 'de_dust2', players: 7, maxPlayers: 16 });
});

test('themes are validated and applied', async (t) => {
	const { server, admin, guest } = await start(t);

	assert.equal((await guest('/theme', { name: 'neon' })).status, 403);
	await ok(admin('/theme', { name: 'neon', useAccent: '1', accent: '#ff0000', background: '/img/backgrounds/golf.jpg' }));
	assert.deepEqual(server.settings.theme, { name: 'neon', accent: '#ff0000', background: '/img/backgrounds/golf.jpg' });
	assert.match(await (await guest('/')).text(), /data-theme="neon"/);
	assert.equal((await guest('/vendor/fonts/orbitron/700.css')).status, 200);

	for (const bad of [{ name: 'nope' }, { name: 'neon', useAccent: '1', accent: 'red;}' }, { name: 'neon', background: '/etc/passwd' }]) {
		assert.match((await admin('/theme', bad)).headers.get('location'), /false/);
	}
});

test('the slide editor is served from the installed package', async (t) => {
	const { admin } = await start(t);

	for (const url of ['/vendor/jodit/jodit.min.js', '/vendor/jodit/jodit.min.css', '/js/editor.js']) {
		assert.equal((await admin(url)).status, 200, url);
	}
	assert.match(await (await admin('/control/slides')).text(), /vendor\/jodit/);
});
