const { requireAdmin } = require('../auth');
const { renderPage } = require('../render');

function register(ctx, router) {
	const { board, io } = ctx;

	const connected = () => [...io.sockets.sockets.values()].map((socket) => ({
		id: socket.id,
		name: String(socket.handshake.auth?.screen ?? '').slice(0, 30),
		ip: socket.handshake.address,
		since: socket.handshake.issued
	}));

	router.get('/control/screens', (req, res) => {
		renderPage(ctx, req, res, 'screens', { screens: connected(), pins: board.data.pins, views: ctx.views() });
	});

	router.post('/screens/refresh', requireAdmin, (req, res) => {
		io.to(String(req.body.id)).emit('refresh', {});
		res.redirect('/control/screens');
	});

	// Make every screen with this name show one view instead of the slide rotation.
	router.post('/screens/pin', requireAdmin, (req, res) => {
		const name = String(req.body.name ?? '').trim();
		const success = /^[\w -]{1,30}$/.test(name) && name !== '__proto__';

		if (success) {
			if (Object.hasOwn(ctx.views(), req.body.view)) {
				board.data.pins[name] = req.body.view;
			} else {
				delete board.data.pins[name];
			}
			board.update();
		}

		res.redirect('/control/screens?success=' + success);
	});
}

module.exports = {
	name: 'screens',
	title: 'Screens',
	description: 'Manage screens and give them their own content.',
	adminOnly: true,
	register,
	snapshot: ({ pins }) => ({ pins }),
	onToggle: (ctx) => ctx.board.update()
};
