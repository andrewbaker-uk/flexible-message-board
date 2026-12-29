const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server/createServer');
const { fetchGroup, groupPath } = require('../server/steam');

const key = '0123456789ABCDEF0123456789ABCDEF';
const ids = Array.from({ length: 150 }, (_, i) => String(76561190000000000n + BigInt(i)));
const xml = `<?xml version="1.0"?><memberList><groupID64>103582791000000000</groupID64><groupDetails>
	<groupName><![CDATA[LAN <crew>]]></groupName><avatarFull><![CDATA[https://avatars.example/a.jpg]]></avatarFull>
	<memberCount>150</memberCount><membersInGame>3</membersInGame><membersOnline>9</membersOnline>
	</groupDetails><memberCount>150</memberCount><members>${ids.map((id) => `<steamID64>${id}</steamID64>`).join('')}</members></memberList>`;

// Stands in for Steam and records what was asked for.
function fakeSteam(requests = []) {
	return async (url) => {
		requests.push(url);
		if (url.startsWith('https://steamcommunity.com/')) {
			return new Response(url.includes('/missing/') ? '<html>Not found</html>' : xml);
		}

		const query = new URL(url).searchParams;
		if (query.get('key') !== key) {
			return new Response('Forbidden', { status: 403 });
		}
		const players = query.get('steamids').split(',').map((id) => {
			const n = ids.indexOf(id);
			const game = { 0: 'Team Fortress 2', 1: 'Left 4 Dead 2', 120: 'Team Fortress 2' }[n];
			return { steamid: id, personaname: `player${n}`, gameextrainfo: game };
		});
		return Response.json({ response: { players } });
	};
}

test('group addresses are recognised, and others refused', () => {
	assert.equal(groupPath('https://steamcommunity.com/groups/my-group/'), 'groups/my-group');
	assert.equal(groupPath('my_group'), 'groups/my_group');
	assert.equal(groupPath('103582791429521412'), 'gid/103582791429521412');
	for (const bad of ['https://evil.example/groups/x', 'a/../b', 'x?y=1', '']) {
		assert.equal(groupPath(bad), null, bad);
	}
});

test('members are looked up in batches and grouped by game', async () => {
	const requests = [];
	const group = await fetchGroup('groups/crew', key, fakeSteam(requests));

	assert.equal(requests.length, 3);
	assert.equal(group.name, 'LAN <crew>');
	assert.deepEqual([group.memberCount, group.online, group.inGame], [150, 9, 3]);
	assert.deepEqual(group.games, [
		{ name: 'Team Fortress 2', players: ['player0', 'player120'] },
		{ name: 'Left 4 Dead 2', players: ['player1'] }
	]);
});

test('without a key only the group counts are read', async () => {
	const requests = [];
	const group = await fetchGroup('groups/crew', '', fakeSteam(requests));

	assert.equal(requests.length, 1);
	assert.deepEqual(group.games, []);
	assert.equal(group.hasPlayers, false);
});

test('errors never contain the key', async () => {
	await assert.rejects(fetchGroup('groups/crew', 'f'.repeat(32), fakeSteam()), (err) => !err.message.includes('ffff') && /403/.test(err.message));
	await assert.rejects(fetchGroup('groups/missing', key, fakeSteam()), /didn't return that group/);
});

test('saving a group shows it on screens without exposing the key', async (t) => {
	const configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fmb-'));
	const server = createServer({ configDir, fetch: fakeSteam() });
	await new Promise((resolve) => server.httpServer.listen(0, resolve));
	t.after(async () => {
		await server.close();
		fs.rmSync(configDir, { recursive: true, force: true });
	});
	const base = `http://127.0.0.1:${server.httpServer.address().port}`;
	let cookie = '';
	const request = async (url, body) => {
		const res = await fetch(base + url, { method: body ? 'POST' : 'GET', body: body && new URLSearchParams(body), headers: { cookie }, redirect: 'manual' });
		cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
		return res;
	};

	assert.equal((await request('/steam/settings', { group: 'crew' })).status, 403);
	await request('/control/admin', { password: '123' });
	const saved = await request('/steam/settings', { group: 'crew', apiKey: key });
	assert.equal(saved.headers.get('location'), '/control/steam?success=true');

	assert.equal(server.board.snapshot().steam.games[0].name, 'Team Fortress 2');
	assert.doesNotMatch(JSON.stringify(server.board.snapshot()), new RegExp(key));
	const page = await (await request('/control/steam')).text();
	assert.match(page, /Team Fortress 2/);
	assert.doesNotMatch(page, new RegExp(key));

	await request('/steam/settings', { group: 'crew', apiKey: '' });
	assert.equal(server.settings.steam.apiKey, key);
	await request('/steam/settings', { group: '', removeKey: '1' });
	assert.equal(server.settings.steam.apiKey, '');
	assert.equal(server.board.snapshot().steam, null);
});
