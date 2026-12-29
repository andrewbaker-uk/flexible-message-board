const crypto = require('node:crypto');
const { requireAdmin } = require('../auth');
const { createBracket, setWinner } = require('../bracket');
const { rateLimit } = require('../limit');
const { renderPage } = require('../render');
const { queryServer } = require('../serverQuery');

const text = (value, max = 60) => String(value ?? '').trim().slice(0, max);
const lfgLifetime = 60 * 60 * 1000;

function register(ctx, router) {
	const { board } = ctx;
	const { data } = board;
	const done = (res, success) => res.redirect('/control/games?success=' + success);
	const save = (res) => {
		board.update();
		done(res, true);
	};

	async function pollServers() {
		if (!data.servers.length || !ctx.enabled('games')) {
			return;
		}

		const before = JSON.stringify(data.servers);
		await Promise.all(data.servers.map(async (server) => {
			const result = await queryServer(server);
			Object.assign(server, { map: undefined, players: undefined, maxPlayers: undefined }, result);
		}));

		if (JSON.stringify(data.servers) !== before) {
			board.update();
		}
	}

	router.get('/control/games', (req, res) => renderPage(ctx, req, res, 'games', { data }));

	router.post('/games/bracket', requireAdmin, (req, res) => {
		const teams = String(req.body.teams ?? '').split('\n').map((name) => text(name, 40)).filter(Boolean);

		if (teams.length < 2 || teams.length > 32) {
			return done(res, false);
		}

		data.bracket = createBracket(text(req.body.title) || 'Tournament', teams);
		save(res);
	});

	router.post('/games/bracket/winner', requireAdmin, (req, res) => {
		const { round, match, side } = req.body;

		if (!data.bracket || !setWinner(data.bracket, Number(round), Number(match), Number(side))) {
			return done(res, false);
		}

		const final = data.bracket.rounds.at(-1)[0];
		if (Number(round) === data.bracket.rounds.length - 1 && final.winner !== null) {
			ctx.events.emit('champion', { name: final.teams[final.winner], title: data.bracket.title });
		}

		save(res);
	});

	router.post('/games/bracket/delete', requireAdmin, (req, res) => {
		data.bracket = null;
		save(res);
	});

	router.post('/games/server', requireAdmin, async (req, res) => {
		const host = text(req.body.host, 100);
		const port = Number(req.body.port);
		const name = text(req.body.name);
		const type = req.body.type === 'source' ? 'source' : 'tcp';

		if (!name || !host || !Number.isInteger(port) || port < 1 || port > 65535) {
			return done(res, false);
		}

		data.servers.push({ id: crypto.randomUUID(), name, host, port, type, address: `${host}:${port}`, online: false });
		await pollServers();
		save(res);
	});

	router.post('/games/server/delete', requireAdmin, (req, res) => {
		data.servers = data.servers.filter((server) => server.id !== req.body.id);
		save(res);
	});

	router.post('/games/score', requireAdmin, (req, res) => {
		const name = text(req.body.name, 40);
		const points = Number(req.body.points);

		if (!name || !Number.isFinite(points)) {
			return done(res, false);
		}

		const entry = data.leaderboard.find((row) => row.name.toLowerCase() === name.toLowerCase());
		if (entry) {
			entry.points += points;
		} else {
			data.leaderboard.push({ name, points });
		}
		data.leaderboard.sort((a, b) => b.points - a.points);
		save(res);
	});

	router.post('/games/score/delete', requireAdmin, (req, res) => {
		data.leaderboard = data.leaderboard.filter((row) => row.name !== req.body.name);
		save(res);
	});

	router.post('/games/lfg', rateLimit(), (req, res) => {
		const player = text(req.body.player, 30);
		const game = text(req.body.game, 40);

		if (!player || !game || data.lfg.length >= 30) {
			return done(res, false);
		}

		data.lfg.push({ id: crypto.randomUUID(), player, game, note: text(req.body.note), added: Date.now() });
		save(res);
	});

	router.post('/games/lfg/delete', requireAdmin, (req, res) => {
		data.lfg = data.lfg.filter((post) => post.id !== req.body.id);
		save(res);
	});

	const poll = setInterval(pollServers, 30_000);
	const expire = setInterval(() => {
		const current = data.lfg.filter((post) => Date.now() - post.added < lfgLifetime);
		if (current.length !== data.lfg.length) {
			data.lfg = current;
			board.update();
		}
	}, 60_000);

	ctx.onClose.push(() => {
		clearInterval(poll);
		clearInterval(expire);
	});
}

module.exports = {
	name: 'games',
	title: 'Games',
	description: 'Tournament bracket, leaderboard, game server status and player finding.',
	views: { bracket: 'Tournament bracket', servers: 'Game servers', leaderboard: 'Leaderboard', lfg: 'Looking for players' },
	register,
	snapshot: (data) => ({
		bracket: data.bracket,
		servers: data.servers.map(({ name, address, online, map, players, maxPlayers }) =>
			({ name, address, online, map, players, maxPlayers })),
		leaderboard: data.leaderboard,
		lfg: data.lfg.map(({ player, game, note }) => ({ player, game, note }))
	}),
	onToggle: (ctx) => ctx.board.update()
};
