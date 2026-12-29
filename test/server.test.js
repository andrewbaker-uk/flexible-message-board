const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { io } = require('socket.io-client');
const { createServer } = require('../server/createServer');

async function start(t, files = {}) {
	const configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fmb-'));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(configDir, name), JSON.stringify(content));
	}

	const server = createServer({ configDir });
	await new Promise((resolve) => server.httpServer.listen(0, resolve));
	t.after(async () => {
		await server.close();
		fs.rmSync(configDir, { recursive: true, force: true });
	});

	const base = `http://127.0.0.1:${server.httpServer.address().port}`;
	let cookie = '';
	const request = async (url, body) => {
		const res = await fetch(base + url, {
			method: body ? 'POST' : 'GET',
			body: body && new URLSearchParams(body),
			headers: { cookie },
			redirect: 'manual'
		});
		cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
		return res;
	};
	const read = (name) => JSON.parse(fs.readFileSync(path.join(configDir, name), 'utf8'));

	return { server, base, request, read };
}

const login = (request, password = '123') => request('/control/admin', { password });

test('pages render', async (t) => {
	const { request, server } = await start(t);
	server.setPluginEnabled('shoutout', true);

	for (const url of ['/', '/healthz', '/control', '/control/slides', '/control/shoutout', '/control/youtube', '/vendor/jquery/jquery.min.js']) {
		assert.equal((await request(url)).status, 200, url);
	}
	await login(request);
	for (const url of ['/control', '/control/slides', '/control/preview', '/control/shoutout', '/control/youtube']) {
		assert.equal((await request(url)).status, 200, url);
	}
});

test('admin actions need a login', async (t) => {
	const { request, server } = await start(t);
	server.setPluginEnabled('shoutout', true);
	const posts = ['/slide', '/sideTemplate', '/slide/settings', '/environment', '/display', '/sound',
		'/shoutout/settings', '/youtube/settings', '/control/admin/update', '/control/admin/refresh', '/control/admin/youtube?id=x'];
	const gets = ['/slide/delete?id=x', '/control/youtube/delete?id=x', '/control/admin/youtube/skip',
		'/control/admin/youtube/play', '/control/slides/edit?id=x'];

	for (const url of posts) {
		assert.equal((await request(url, { a: '1' })).status, 403, url);
	}
	for (const url of gets) {
		assert.equal((await request(url)).status, 403, url);
	}
	assert.equal((await login(request, 'wrong')).status, 401);
	assert.equal(server.screen.messages.length, 0);
});

test('slides can be added and deleted', async (t) => {
	const { request, server, read } = await start(t);
	await login(request);

	await request('/slide', { content: '<p>Hi</p>', expire: '0', delay: '15' });
	const [slide] = read('messages.json');
	assert.equal(slide.content, '<p>Hi</p>');

	const res = await request(`/slide/delete?id=${slide.id}`);
	assert.equal(res.headers.get('location'), '/control/slides?success=true');
	assert.deepEqual(read('messages.json'), []);
	assert.equal(server.screen.currentMessage, null);

	await request('/slide', { content: 'Again', expire: '0', delay: '15' });
	assert.equal(server.screen.currentMessage.content, 'Again');
});

test('slides expire', async (t) => {
	const { server } = await start(t);
	server.screen.addMessage({ type: 'slide', content: 'x', expire: 60, delay: 15 });

	server.screen.removeExpiredMessages(Date.now() + 59_000);
	assert.equal(server.screen.messages.length, 1);
	server.screen.removeExpiredMessages(Date.now() + 61_000);
	assert.equal(server.screen.messages.length, 0);
});

test('version 2 password hashes still work and are upgraded', async (t) => {
	const salt = 'cbfbc0722e6b6539';
	const adminPassword = crypto.createHmac('sha512', salt).update('old-pass').digest('hex');
	const { request, read } = await start(t, { 'settings.json': { adminPassword, salt } });

	assert.equal((await login(request, 'old-pass')).status, 302);
	assert.match(read('settings.json').adminPassword, /^scrypt:/);
	assert.equal(read('settings.json').salt, undefined);
	assert.equal((await login(request, 'old-pass')).status, 302);
});

test('video IDs are validated and queued', async (t) => {
	const { request, read } = await start(t);

	await request('/youtube', { watch: '"><script>' });
	await request('/youtube', { watch: 'dQw4w9WgXcQ' });

	assert.deepEqual(read('settings.json').youtube.moderationQueue.map((v) => v.content), ['dQw4w9WgXcQ']);
});

test('screens get an escaped shoutout and no secrets', async (t) => {
	const { request, base } = await start(t);
	await login(request);
	await request('/plugins', { name: 'shoutout', enabled: '1' });

	const socket = io(base, { transports: ['websocket'] });
	t.after(() => socket.close());
	const next = (event) => new Promise((resolve) => socket.once(event, resolve));

	const initial = await next('initialise');
	assert.deepEqual(Object.keys(initial.settings).sort(), ['layout', 'resolution', 'sound', 'theme']);

	const shoutout = next('shoutout-new');
	await request('/shoutout', { content: '<b>hi</b>' });
	assert.equal((await shoutout).content, '&lt;b&gt;hi&lt;/b&gt;');
});
