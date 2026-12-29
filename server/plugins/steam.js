const { requireAdmin } = require('../auth');
const { renderPage } = require('../render');
const { fetchGroup, groupPath } = require('../steam');

const refreshEvery = 2 * 60 * 1000;

function register(ctx, router) {
	const { board, settings } = ctx;
	const { data } = board;
	const apiKey = () => process.env.STEAM_API_KEY || settings.steam.apiKey;
	let error = '';
	let latest = 0;

	settings.steam = { group: '', apiKey: '', ...settings.steam };

	async function refresh() {
		const { group } = settings.steam;
		const request = ++latest;

		if (!group || !ctx.enabled('steam')) {
			return;
		}

		try {
			const result = await fetchGroup(group, apiKey(), ctx.fetch);

			// Ignore an answer that a newer request (perhaps for another group) has overtaken.
			if (request === latest) {
				error = '';
				data.steam = { ...result, updated: Date.now() };
				board.update();
			}
		} catch (err) {
			// Keep showing the last good information.
			if (request === latest) {
				error = err.message;
				console.log('Steam update failed: ' + err.message);
			}
		}
	}

	router.get('/control/steam', (req, res) => {
		const admin = Boolean(req.session.adminPermission);

		renderPage(ctx, req, res, 'steam', {
			group: admin ? settings.steam.group : '',
			hasKey: Boolean(apiKey()),
			keyFromEnvironment: Boolean(process.env.STEAM_API_KEY),
			info: admin ? data.steam : null,
			error: admin ? error : ''
		});
	});

	router.post('/steam/settings', requireAdmin, async (req, res) => {
		const input = String(req.body.group ?? '').trim();
		const group = input ? groupPath(input) : '';
		const key = String(req.body.apiKey ?? '').trim();

		if (group === null || (key && !/^[0-9A-Fa-f]{32}$/.test(key))) {
			return res.redirect('/control/steam?success=false');
		}

		if (group !== settings.steam.group) {
			data.steam = null;
			error = '';
			latest += 1;
		}

		settings.steam.group = group;
		if (req.body.removeKey === '1') {
			settings.steam.apiKey = '';
		} else if (key) {
			settings.steam.apiKey = key;
		}

		ctx.config.saveSettings(settings);
		board.update();
		await refresh();
		res.redirect('/control/steam?success=' + !error);
	});

	router.post('/steam/refresh', requireAdmin, async (req, res) => {
		await refresh();
		res.redirect('/control/steam?success=' + !error);
	});

	const timer = setInterval(refresh, refreshEvery);
	ctx.onClose.push(() => clearInterval(timer));
	setImmediate(refresh);
}

module.exports = {
	name: 'steam',
	title: 'Steam',
	description: 'Show your Steam group and what members are playing.',
	adminOnly: true,
	views: { steam: 'Steam group' },
	register,
	snapshot: ({ steam }) => ({ steam: steam ?? null }),
	onToggle: (ctx) => ctx.board.update()
};
