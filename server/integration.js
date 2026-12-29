const { requireAdmin } = require('./auth');
const { renderPage } = require('./render');

/**
 * The settings page shared by integrations: saved fields, a status line and action buttons.
 * Secret values are never sent back to the browser.
 */
function integration(ctx, router, { name, title, intro, fields = [], actions = {}, status, every, run, onSave, onDisable }) {
	const { settings } = ctx;
	const state = { error: '', updated: 0 };
	let queue = Promise.resolve();
	let waiting = null;

	settings[name] = { ...settings[name] };
	const values = settings[name];

	// Runs the integration's job, keeping the last good result if the other service fails.
	async function job() {
		if (!run || !ctx.enabled(name)) {
			return;
		}

		try {
			if (await run(values) !== false) {
				Object.assign(state, { error: '', updated: Date.now() });
			}
		} catch (err) {
			state.error = err.message;
			console.log(`${title}: ${err.message}`);
		}
	}

	// One run at a time, with at most one more waiting, so that new settings are never skipped.
	function refresh() {
		waiting ??= queue = queue.then(() => {
			waiting = null;
			return job();
		});

		return waiting;
	}

	router.get(`/control/${name}`, (req, res) => {
		const admin = Boolean(req.session.adminPermission);

		renderPage(ctx, req, res, 'integration', {
			integration: { name, title, intro, hasRun: Boolean(run) },
			fields: fields.map(({ key, label, secret, placeholder }) => ({
				key, label, secret, placeholder,
				value: admin && !secret ? values[key] ?? '' : '',
				saved: Boolean(values[key])
			})),
			actions: Object.entries(actions).map(([id, action]) => ({ id, label: action.label })),
			state: admin ? state : {},
			lines: admin && status ? status(values) : [],
			views: Object.keys(ctx.views()).filter((view) => view.startsWith(name))
		});
	});

	router.post(`/${name}/settings`, requireAdmin, async (req, res) => {
		const next = { ...values };

		for (const { key, secret, check = (value) => value } of fields) {
			const input = String(req.body[key] ?? '').trim();

			if (secret && req.body[`clear-${key}`] === '1') {
				next[key] = '';
			} else if (input || !secret) {
				const checked = input ? check(input) : '';

				if (checked === null) {
					return res.redirect(`/control/${name}?success=false`);
				}
				next[key] = checked;
			}
		}

		Object.assign(values, next);
		state.error = '';
		ctx.config.saveSettings(settings);
		onSave?.(values);
		await refresh();
		res.redirect(`/control/${name}?success=${!state.error}`);
	});

	for (const [id, action] of Object.entries(actions)) {
		router.post(`/${name}/${id}`, requireAdmin, async (req, res) => {
			try {
				await action.run(values);
				state.error = '';
			} catch (err) {
				state.error = err.message;
			}
			res.redirect(`/control/${name}?success=${!state.error}`);
		});
	}

	if (every) {
		const timer = setInterval(refresh, every);
		ctx.onClose.push(() => clearInterval(timer));
	}
	setImmediate(refresh);
	ctx.events.on('toggle', (plugin, on) => {
		if (plugin === name) {
			on ? refresh() : onDisable?.();
		}
	});

	return { values, refresh };
}

// Fetches from another service with a time limit. Addresses can hold keys, so errors don't include them.
async function request(fetch, url, what, options = {}) {
	let response;

	try {
		response = await fetch(url, { ...options, signal: AbortSignal.timeout(10_000) });
	} catch {
		throw new Error(`${what} couldn't be reached.`);
	}

	if (!response.ok) {
		throw new Error(`${what} answered with error ${response.status}.`);
	}

	return response;
}

module.exports = { integration, request };
