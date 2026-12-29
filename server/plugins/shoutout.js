const crypto = require('node:crypto');
const { requireAdmin } = require('../auth');
const { rateLimit } = require('../limit');
const { renderPage } = require('../render');

const layouts = ['shoutoutRight', 'shoutoutBottom'];
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\\': '&#92;' };

function register(ctx, router) {
	const { screen, settings, io, board } = ctx;

	settings.shoutout = { striptags: true, moderation: false, ...settings.shoutout };

	const publish = (content) => io.emit('shoutout-new', {
		content: settings.shoutout.striptags ? content.replace(/[&<>"\\]/g, (char) => entities[char]) : content,
		sound: settings.sound
	});

	// Used by other plugins, such as Discord. Their senders are already trusted.
	ctx.actions.shoutout = (content) => publish(String(content).slice(0, 280));

	router.get('/control/shoutout', (req, res) => {
		renderPage(ctx, req, res, 'shoutout', { queue: board.data.shoutoutQueue });
	});

	router.post('/shoutout', rateLimit(), (req, res) => {
		let content = String(req.body.content ?? '').slice(0, 280);
		const success = content.trim() !== '';

		if (success) {
			console.log('Shoutout submitted from ip: ' + req.ip);

			if (settings.shoutout.moderation && !req.session.adminPermission) {
				if (board.data.shoutoutQueue.length < 100) {
					board.data.shoutoutQueue.push({ id: crypto.randomUUID(), content, ip: req.ip });
					board.update();
				}
			} else {
				publish(content);
			}
		}

		res.redirect('/control/shoutout?success=' + success);
	});

	router.post('/shoutout/moderate', requireAdmin, (req, res) => {
		const queue = board.data.shoutoutQueue;
		const index = queue.findIndex((item) => item.id === req.body.id);

		if (index !== -1) {
			const [item] = queue.splice(index, 1);
			if (req.body.approve === '1') {
				publish(item.content);
			}
			board.update();
		}

		res.redirect('/control/shoutout?success=' + (index !== -1));
	});

	router.post('/shoutout/settings', requireAdmin, (req, res) => {
		settings.shoutout.moderation = req.body.shoutoutModeration === '1';
		settings.shoutout.striptags = req.body.shoutoutStripTags === '1';
		if (layouts.includes(req.body.shoutoutLayout)) {
			settings.layout = req.body.shoutoutLayout;
		}

		screen.updateSettings();
		res.redirect('/control/shoutout?success=true');
	});
}

// The ticker takes up part of the screen only while the plugin is on.
function applyLayout({ settings, screen }, enabled) {
	if (!enabled) {
		settings.layout = 'fullscreen';
	} else if (!layouts.includes(settings.layout)) {
		settings.layout = 'shoutoutRight';
	}
	screen.updateSettings();
}

module.exports = {
	name: 'shoutout',
	title: 'Shoutout',
	description: 'Messages from attendees on a ticker.',
	// Off unless it was already on before plugins could be managed.
	defaultEnabled: (settings) => Boolean(settings.shoutout?.enabled),
	client: true,
	register,
	onToggle: applyLayout
};
