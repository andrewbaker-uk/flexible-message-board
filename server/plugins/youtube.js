const { requireAdmin } = require('../auth');
const { rateLimit } = require('../limit');
const { renderPage } = require('../render');

const videoId = /^[\w-]{11}$/;

function register(ctx, router) {
	const { screen, settings, io } = ctx;

	settings.youtube = {
		moderationEnabled: true,
		noModerationPriority: 2,
		moderationQueue: [],
		...settings.youtube
	};
	const youtube = settings.youtube;

	const takeFromQueue = (id) => {
		const index = youtube.moderationQueue.findIndex((video) => video.content === id);

		if (index === -1) {
			return false;
		}

		youtube.moderationQueue.splice(index, 1);
		return true;
	};

	// Approved videos waiting their turn. People vote to move them up.
	const upcoming = () => screen.messages.filter((m) => m.type === 'youtube' && m !== screen.currentMessage);
	const voters = new WeakMap();

	router.post('/youtube/vote', (req, res) => {
		const video = upcoming().find((message) => message.id === req.body.id);
		const seen = voters.get(video) ?? new Set();
		const success = Boolean(video) && !seen.has(req.ip);

		if (success) {
			voters.set(video, seen.add(req.ip));
			video.votes = (video.votes ?? 0) + 1;
			screen.reorder(upcoming().sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0)).map((m) => m.id));
		}

		res.redirect('/control/youtube?success=' + success);
	});

	router.get('/control/youtube', (req, res) => {
		renderPage(ctx, req, res, 'youtube', { moderationQueue: youtube.moderationQueue, upcoming: upcoming() });
	});

	router.post('/youtube', rateLimit(), (req, res) => {
		const content = String(req.body.watch ?? '').trim();
		const success = videoId.test(content);

		if (success) {
			console.log('YouTube submitted from ip: ' + req.ip);

			if (youtube.moderationEnabled) {
				youtube.moderationQueue.push({ content, ip: req.ip });
				ctx.config.saveSettings(settings);
			} else {
				screen.addMessage({ type: 'youtube', content, priority: youtube.noModerationPriority });
			}
		}

		res.redirect('/control/youtube?success=' + success);
	});

	router.get('/control/youtube/delete', requireAdmin, (req, res) => {
		const success = takeFromQueue(req.query.id);

		if (success) {
			ctx.config.saveSettings(settings);
		}

		res.redirect('/control/youtube?success=' + success);
	});

	router.post('/control/admin/youtube', requireAdmin, (req, res) => {
		const success = takeFromQueue(req.query.id);

		if (success) {
			ctx.config.saveSettings(settings);
			screen.addMessage({
				type: 'youtube',
				content: req.query.id,
				priority: Number.parseInt(req.body.priority, 10)
			});
		}

		res.redirect('/control/youtube?success=' + success);
	});

	router.get('/control/admin/youtube/play', requireAdmin, (req, res) => {
		io.emit('youtube-play', null);
		res.redirect('/control/youtube');
	});

	router.get('/control/admin/youtube/skip', requireAdmin, (req, res) => {
		if (screen.currentMessage?.type === 'youtube') {
			screen.removeMessage(screen.currentMessage);
		}

		res.redirect('/control/youtube');
	});

	router.post('/youtube/settings', requireAdmin, (req, res) => {
		youtube.moderationEnabled = req.body.moderationEnabled === '1';

		const priority = Number.parseInt(req.body.noModerationPriority, 10);
		if ([1, 2, 3].includes(priority)) {
			youtube.noModerationPriority = priority;
		}

		screen.updateSettings();
		res.redirect('/control/youtube?success=true');
	});

	io.on('connection', (socket) => {
		socket.on('youtube-finished', (data) => {
			// Screens are unauthenticated: they may only finish the video that is playing.
			const current = screen.currentMessage;

			if (current?.type === 'youtube' && current.id === data?.message?.id) {
				screen.removeMessage(current);
			}
		});
	});
}

module.exports = {
	name: 'youtube',
	title: 'YouTube',
	description: 'Video requests and voting.',
	client: true,
	register
};
