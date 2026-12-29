const fs = require('node:fs');
const path = require('node:path');
const express = require('express');

const pluginDir = path.join(__dirname, 'plugins');

/**
 * Loads every file in server/plugins and lets admins switch each one on and off.
 *
 * A plugin exports { name, title, description, register(ctx, router) } and optionally:
 *   defaultEnabled  true, false or (settings) => boolean. Default true.
 *   requires        names of plugins that must also be on
 *   adminOnly       hide the navigation link from visitors
 *   client          has a screen script in public/js/plugins
 *   views           { id: label } of board views it provides
 *   snapshot        (data, current) => the data that screens receive from it
 *   onToggle        (ctx, enabled) => anything to do when it's switched
 */
function loadPlugins(ctx) {
	const plugins = fs.readdirSync(pluginDir)
		.filter((name) => name.endsWith('.js'))
		.map((file) => require(path.join(pluginDir, file)))
		// A plugin that needs another comes after it, so it can add to what that one publishes.
		.sort((a, b) => Number(Boolean(a.requires)) - Number(Boolean(b.requires)));
	const byName = new Map(plugins.map((plugin) => [plugin.name, plugin]));
	const { settings } = ctx;

	settings.plugins = { ...settings.plugins };
	for (const plugin of plugins) {
		const fallback = plugin.defaultEnabled ?? true;
		settings.plugins[plugin.name] ??= typeof fallback === 'function' ? fallback(settings) : fallback;
	}

	const enabled = (name) => Boolean(settings.plugins[name])
		&& byName.has(name)
		&& (byName.get(name).requires ?? []).every(enabled);
	const active = () => plugins.filter((plugin) => enabled(plugin.name));
	const views = () => Object.assign({}, ...active().map((plugin) => plugin.views));
	const routers = express.Router();

	Object.assign(ctx, { enabled, views, plugins });

	for (const plugin of plugins) {
		const router = express.Router();
		plugin.register(ctx, router);
		// A disabled plugin's routes don't exist.
		routers.use((req, res, next) => (enabled(plugin.name) ? router(req, res, next) : next()));
	}

	function setEnabled(name, on) {
		if (!byName.has(name)) {
			return false;
		}

		const before = new Map(plugins.map((plugin) => [plugin.name, enabled(plugin.name)]));
		settings.plugins[name] = Boolean(on);

		for (const plugin of plugins) {
			if (before.get(plugin.name) !== enabled(plugin.name)) {
				plugin.onToggle?.(ctx, enabled(plugin.name));
				ctx.events.emit('toggle', plugin.name, enabled(plugin.name));
			}
		}

		return true;
	}

	return { router: routers, setEnabled, active };
}

module.exports = { loadPlugins };
