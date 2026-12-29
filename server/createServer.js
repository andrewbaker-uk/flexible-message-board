const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const session = require('express-session');
const { Server } = require('socket.io');
const { createBoard } = require('./board');
const { createConfig } = require('./config');
const { loadPlugins } = require('./pluginManager');
const { createRoutes } = require('./routes');
const { themes } = require('./themes');
const { Screen, publicSettings } = require('./Screen');

const publicDir = path.join(__dirname, '../public');

// `fetch` can be replaced, so that tests don't call outside services.
function createServer({ configDir, fetch = globalThis.fetch } = {}) {
	const config = createConfig(configDir);
	const settings = config.readSettings();
	const app = express();
	const httpServer = http.createServer(app);
	const io = new Server(httpServer);
	const screen = new Screen({ io, settings, config });
	let manager;
	const board = createBoard({ config, io, activePlugins: () => manager?.active() ?? [] });
	const ctx = { config, settings, io, screen, board, fetch, events: new EventEmitter(), actions: {}, onClose: [] };

	// Set TRUST_PROXY when running behind a reverse proxy, so client IPs are correct.
	if (process.env.TRUST_PROXY) {
		app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
	}

	app.locals.themes = themes;
	app.set('view engine', 'pug');
	app.set('views', path.join(publicDir, 'views'));

	app.use('/vendor/jquery', express.static(path.dirname(require.resolve('jquery'))));
	app.use('/vendor/bootstrap', express.static(path.join(path.dirname(require.resolve('bootstrap/package.json')), 'dist')));
	app.use('/vendor/fonts', express.static(path.join(__dirname, '../node_modules/@fontsource')));
	app.use('/vendor/jodit', express.static(path.join(__dirname, '../node_modules/jodit/es2015')));
	app.use(express.static(publicDir));
	app.use('/uploads', express.static(path.join(config.dir, 'uploads'), {
		setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff')
	}));
	app.use(express.urlencoded({ extended: false, limit: '1mb' }));
	app.use((req, res, next) => {
		req.body ??= {};
		next();
	});
	app.use(session({
		secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
		resave: false,
		saveUninitialized: false,
		cookie: { httpOnly: true, sameSite: 'strict' }
	}));

	manager = loadPlugins(ctx);
	ctx.setPluginEnabled = manager.setEnabled;
	// Skip videos and views that belong to a disabled plugin.
	screen.visible = (message) => (message.type === 'youtube' ? ctx.enabled('youtube')
		: message.type !== 'view' || Object.hasOwn(ctx.views(), message.view));
	if (!ctx.enabled('shoutout')) {
		settings.layout = 'fullscreen';
	}

	app.use(createRoutes(ctx));
	app.use(manager.router);
	app.use((err, req, res, next) => {
		if (err.name !== 'MulterError') {
			return next(err);
		}
		res.status(413).send('Upload refused. Images can be up to 8 MB.');
	});

	io.on('connection', (socket) => {
		socket.emit('board', board.snapshot());
		socket.emit('initialise', { message: screen.currentMessage, settings: publicSettings(settings) });
	});

	screen.load();

	const close = () => new Promise((resolve) => {
		screen.stop();
		ctx.onClose.forEach((stop) => stop());
		io.close(() => resolve());
		httpServer.closeAllConnections();
	});

	return { app, httpServer, close, ...ctx };
}

module.exports = { createServer };
