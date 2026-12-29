function renderPage(ctx, req, res, view, locals = {}) {
	res.render(view, {
		screenAvailable: true,
		adminPermission: req.session.adminPermission || false,
		settings: ctx.settings,
		pluginsList: Object.fromEntries(ctx.plugins
			.filter((plugin) => ctx.enabled(plugin.name) && (req.session.adminPermission || !plugin.adminOnly))
			.map((plugin) => [plugin.name, plugin.title])),
		enabled: ctx.enabled,
		...locals
	});
}

// Parses a non-negative whole number of seconds; returns the fallback for anything else.
function toSeconds(value, fallback) {
	const number = Number.parseInt(value, 10);

	return number >= 0 ? number : fallback;
}

module.exports = { renderPage, toSeconds };
