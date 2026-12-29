const crypto = require('node:crypto');
const QRCode = require('qrcode');
const { requireAdmin } = require('../auth');
const { renderPage, toSeconds } = require('../render');

const text = (value, max = 200) => String(value ?? '').trim().slice(0, max);

function register(ctx, router) {
	const { board, screen, settings } = ctx;
	const { data } = board;
	const done = (res, success) => res.redirect('/control/event?success=' + success);
	const save = (res) => {
		board.update();
		done(res, true);
	};
	const remove = (list, id) => list.splice(0, list.length, ...list.filter((item) => item.id !== id));

	router.get('/control/event', (req, res) => renderPage(ctx, req, res, 'event', { data }));

	router.post('/event/timer', requireAdmin, (req, res) => {
		const label = text(req.body.label, 80);
		const minutes = Number(req.body.minutes);

		if (!label || !(minutes > 0)) {
			return done(res, false);
		}

		data.timers.push({ id: crypto.randomUUID(), label, end: Date.now() + minutes * 60_000 });
		save(res);
	});

	router.post('/event/timer/delete', requireAdmin, (req, res) => {
		remove(data.timers, req.body.id);
		save(res);
	});

	// Times arrive as epoch milliseconds, converted by the browser from the organiser's local time.
	router.post('/event/schedule', requireAdmin, (req, res) => {
		const content = String(req.body.content ?? '').trim();
		const at = Number(req.body.at);
		const delay = toSeconds(req.body.delay, settings.slideDisplay);

		if (!content || !(at > 0) || !(delay > 0)) {
			return done(res, false);
		}

		data.scheduled.push({
			id: crypto.randomUUID(),
			content,
			at,
			delay: Number(delay),
			expire: toSeconds(req.body.expire, 0),
			priority: req.body.urgent === '1' ? 1 : 2
		});
		save(res);
	});

	router.post('/event/schedule/delete', requireAdmin, (req, res) => {
		remove(data.scheduled, req.body.id);
		save(res);
	});

	router.post('/event/timetable', requireAdmin, (req, res) => {
		const title = text(req.body.title, 80);
		const start = Number(req.body.start);
		const end = Number(req.body.end);

		if (!title || !(start > 0) || !(end > start)) {
			return done(res, false);
		}

		data.timetable.push({ id: crypto.randomUUID(), title, start, end });
		data.timetable.sort((a, b) => a.start - b.start);
		save(res);
	});

	router.post('/event/timetable/delete', requireAdmin, (req, res) => {
		remove(data.timetable, req.body.id);
		save(res);
	});

	router.post('/event/nownext', requireAdmin, (req, res) => {
		data.showNowNext = req.body.show === '1';
		save(res);
	});

	const announce = (input) => {
		const message = text(input);

		data.announcement = message ? { id: crypto.randomUUID(), text: message, sound: settings.sound } : null;
		board.update();
		if (message) {
			ctx.events.emit('announcement', message);
		}
	};
	ctx.actions.announce = announce;

	router.post('/event/announce', requireAdmin, (req, res) => {
		announce(req.body.text);
		done(res, true);
	});

	router.post('/event/qr', requireAdmin, async (req, res) => {
		const url = text(req.body.url, 300);

		if (!/^https?:\/\/\S+$/.test(url)) {
			return done(res, false);
		}

		data.qr = { url, image: await QRCode.toDataURL(url, { margin: 1, width: 320 }), show: req.body.show === '1' };
		save(res);
	});

	// Release due slides and drop finished countdowns (a minute after they reach zero).
	const tick = setInterval(() => {
		if (!ctx.enabled('event')) {
			return;
		}

		const now = Date.now();
		const finished = data.timers.filter((timer) => timer.end <= now && !timer.finished);
		finished.forEach((timer) => {
			timer.finished = true;
			ctx.events.emit('countdown', timer.label);
		});
		if (finished.length) {
			ctx.config.saveData(data);
		}

		const due = data.scheduled.filter((slide) => slide.at <= now);
		const timers = data.timers.filter((timer) => timer.end > now - 60_000);

		if (!due.length && timers.length === data.timers.length) {
			return;
		}

		data.timers = timers;
		data.scheduled = data.scheduled.filter((slide) => slide.at > now);
		due.forEach(({ content, delay, expire, priority }) =>
			screen.addMessage({ type: 'slide', content, delay, expire, priority }));
		board.update();
	}, 1000);

	ctx.onClose.push(() => clearInterval(tick));
}

module.exports = {
	name: 'event',
	title: 'Event',
	description: 'Announcements, countdowns, scheduled slides, timetable and QR code.',
	adminOnly: true,
	views: { timetable: 'Timetable' },
	register,
	snapshot: ({ timers, timetable, showNowNext, announcement, qr }) => ({ timers, timetable, showNowNext, announcement, qr }),
	onToggle: (ctx) => ctx.board.update()
};
