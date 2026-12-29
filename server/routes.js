const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { requireAdmin } = require('./auth');
const { rateLimit } = require('./limit');
const { receiveImage, saveImage, deleteImage } = require('./uploads');
const { hashPassword, verifyPassword } = require('./passwords');
const { renderPage, toSeconds } = require('./render');
const { slideTemplate } = require('./slideTemplate');
const { themes } = require('./themes');

const backgroundDir = path.join(__dirname, '../public/img/backgrounds');

function createRoutes(ctx) {
	const { screen, settings } = ctx;
	const router = express.Router();
	const uploadDir = path.join(ctx.config.dir, 'uploads');

	const renderSlideList = (req, res, template) => renderPage(ctx, req, res, 'slides', {
		slideTemplate: template ?? {
			expire: settings.slideExpire,
			delay: settings.slideDisplay,
			content: 'Your slide goes here...'
		},
		templateImages: fs.readdirSync(backgroundDir),
		images: ctx.board.data.images,
		slides: screen.messages.filter((message) => message.type === 'slide' || message.type === 'view')
	});

	// Background choices: the bundled pictures and anything uploaded from the slides page.
	const backgrounds = () => [
		...fs.readdirSync(backgroundDir).map((file) => `/img/backgrounds/${file}`),
		...ctx.board.data.images.map((file) => `/uploads/${file}`)
	];

	router.get('/', (req, res) => {
		res.render('screen', { settings, plugins: ctx.plugins.filter((plugin) => plugin.client).map((plugin) => plugin.name) });
	});

	router.get('/join', (req, res) => renderPage(ctx, req, res, 'join'));

	router.get('/healthz', (req, res) => res.json({ status: 'ok' }));

	router.get('/control', (req, res) => renderPage(ctx, req, res, 'index', { backgrounds: backgrounds() }));

	router.get('/control/plugins', (req, res) => renderPage(ctx, req, res, 'plugins', {
		available: ctx.plugins.map(({ name, title, description, requires = [] }) => ({
			name, title, description,
			requires: requires.map((needed) => ctx.plugins.find((plugin) => plugin.name === needed)?.title ?? needed),
			on: settings.plugins[name],
			active: ctx.enabled(name)
		})).sort((a, b) => a.title.localeCompare(b.title))
	}));

	router.post('/plugins', requireAdmin, (req, res) => {
		const success = ctx.setPluginEnabled(req.body.name, req.body.enabled === '1');

		if (success) {
			screen.updateSettings();
			ctx.board.update();
			// Move off anything that has just disappeared, or show what has just returned.
			if (!screen.currentMessage || !screen.visible(screen.currentMessage)) {
				screen.showNext();
			}
		}

		res.redirect('/control/plugins?success=' + success);
	});

	router.post('/theme', requireAdmin, (req, res) => {
		const { name, background = '' } = req.body;
		const accent = req.body.useAccent === '1' ? String(req.body.accent) : '';
		const success = Object.hasOwn(themes, name)
			&& (accent === '' || /^#[0-9a-f]{6}$/i.test(accent))
			&& (background === '' || backgrounds().includes(background));

		if (success) {
			settings.theme = { name, accent, background };
			screen.updateSettings();
		}

		res.redirect('/control?success=' + success);
	});

	router.post('/control/admin', rateLimit({ max: 10 }), (req, res) => {
		if (!verifyPassword(String(req.body.password ?? ''), settings.adminPassword, settings.salt)) {
			return res.status(401).json({ password: false });
		}

		// Upgrade a version 2 hash now that the plain password is known.
		if (settings.salt) {
			settings.adminPassword = hashPassword(req.body.password);
			delete settings.salt;
			screen.updateSettings();
		}

		req.session.regenerate((err) => {
			if (err) {
				return res.sendStatus(500);
			}
			req.session.adminPermission = true;
			res.redirect(req.get('Referer') || '/control');
		});
	});

	router.post('/control/admin/logout', (req, res) => {
		req.session.destroy(() => res.redirect('/control'));
	});

	router.post('/control/admin/update', requireAdmin, (req, res) => {
		const { passwordOld, password, passwordConfirm } = req.body;
		const success = Boolean(password)
			&& password === passwordConfirm
			&& verifyPassword(String(passwordOld ?? ''), settings.adminPassword, settings.salt);

		if (success) {
			settings.adminPassword = hashPassword(password);
			delete settings.salt;
			screen.updateSettings();
		}

		res.redirect('/control?success=' + success);
	});

	router.post('/control/admin/refresh', requireAdmin, (req, res) => {
		ctx.io.emit('refresh', {});
		res.redirect('/control');
	});

	router.get('/control/preview', requireAdmin, (req, res) => res.render('preview', { settings }));

	router.get('/control/slides', (req, res) => renderSlideList(req, res));

	router.get('/control/slides/edit', requireAdmin, (req, res) => {
		renderSlideList(req, res, screen.findMessageById(req.query.id));
	});

	router.post('/slide', requireAdmin, (req, res) => {
		const { content } = req.body;
		const expire = toSeconds(req.body.expire);
		const delay = toSeconds(req.body.delay);
		const success = Boolean(content) && expire !== undefined && delay > 0;

		if (success) {
			screen.addMessage({ type: 'slide', content, expire, delay });
		}

		res.redirect('/control/slides?success=' + success);
	});

	router.post('/sideTemplate', requireAdmin, (req, res) => {
		const { templateImage, box1head, box1sub = '', box2head, box2sub = '' } = req.body;
		const success = Boolean(box1head && box2head)
			&& fs.readdirSync(backgroundDir).includes(templateImage);

		if (success) {
			screen.addMessage({
				type: 'slide',
				content: slideTemplate(templateImage, box1head, box1sub, box2head, box2sub),
				expire: toSeconds(settings.slideExpire, 0),
				delay: toSeconds(settings.slideDisplay, 15)
			});
		}

		res.redirect('/control/slides?success=' + success);
	});

	router.get('/slide/delete', requireAdmin, (req, res) => {
		const success = screen.removeMessage(screen.findMessageById(req.query.id));

		res.redirect('/control/slides?success=' + success);
	});

	router.post('/rotation/view', requireAdmin, (req, res) => {
		const success = Object.hasOwn(ctx.views(), req.body.view);

		if (success) {
			screen.addMessage({ type: 'view', view: req.body.view, expire: 0, delay: toSeconds(settings.slideDisplay, 15) });
		}

		res.redirect('/control/slides?success=' + success);
	});

	router.post('/slides/order', requireAdmin, (req, res) => {
		screen.reorder(String(req.body.ids ?? '').split(','));
		res.sendStatus(204);
	});

	router.post('/slides/image', requireAdmin, receiveImage, (req, res) => {
		const file = saveImage(uploadDir, req.file);

		if (file) {
			ctx.board.data.images.push(file);
			ctx.board.update();

			if (req.body.addSlide === '1') {
				screen.addMessage({
					type: 'slide',
					content: `<img src="/uploads/${file}" style="max-width:100%;max-height:100vh">`,
					expire: 0,
					delay: toSeconds(settings.slideDisplay, 15)
				});
			}
		}

		res.redirect('/control/slides?success=' + Boolean(file));
	});

	router.post('/slides/image/delete', requireAdmin, (req, res) => {
		const { images } = ctx.board.data;
		const index = images.indexOf(req.body.file);

		if (index !== -1) {
			deleteImage(uploadDir, images.splice(index, 1)[0]);
			ctx.board.update();

			if (settings.theme.background === `/uploads/${req.body.file}`) {
				settings.theme.background = '';
				screen.updateSettings();
			}
		}

		res.redirect('/control/slides?success=' + (index !== -1));
	});

	router.post('/slide/settings', requireAdmin, (req, res) => {
		const expire = toSeconds(req.body.slideExpire);
		const display = toSeconds(req.body.slideDisplay);
		const success = expire !== undefined && display > 0;

		if (success) {
			settings.slideExpire = expire;
			settings.slideDisplay = display;
			screen.updateSettings();
		}

		res.redirect('/control/slides?success=' + success);
	});

	router.post('/environment', requireAdmin, (req, res) => {
		const port = Number(req.body.port);
		const success = Number.isInteger(port) && port > 0 && port < 65536;

		if (success) {
			settings.port = port;
			screen.updateSettings();
		}

		res.redirect('/control?success=' + success);
	});

	router.post('/display', requireAdmin, (req, res) => {
		const x = Number.parseInt(req.body.resolutionX, 10);
		const y = Number.parseInt(req.body.resolutionY, 10);
		const success = x > 0 && y > 0;

		if (success) {
			settings.resolution = { x, y };
			screen.updateSettings();
		}

		res.redirect('/control?success=' + success);
	});

	router.post('/sound', requireAdmin, (req, res) => {
		const success = settings.availableSounds.includes(req.body.sound);

		if (success) {
			settings.sound = req.body.sound;
			screen.updateSettings();
		}

		res.redirect('/control?success=' + success);
	});

	return router;
}

module.exports = { createRoutes };
