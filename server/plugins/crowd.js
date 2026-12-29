const crypto = require('node:crypto');
const path = require('node:path');
const { requireAdmin } = require('../auth');
const { rateLimit } = require('../limit');
const { renderPage } = require('../render');
const { receiveImage, saveImage, deleteImage } = require('../uploads');

const text = (value, max = 80) => String(value ?? '').trim().slice(0, max);

function register(ctx, router) {
	const { board } = ctx;
	const { data } = board;
	const uploadDir = path.join(ctx.config.dir, 'uploads');
	const done = (res, success) => res.redirect('/control/crowd?success=' + success);
	const save = (res) => {
		board.update();
		done(res, true);
	};
	const limit = rateLimit();

	router.get('/control/crowd', (req, res) => {
		renderPage(ctx, req, res, 'crowd', { data, voted: data.poll?.voters.includes(req.ip) });
	});

	router.post('/crowd/poll', requireAdmin, (req, res) => {
		const question = text(req.body.question, 120);
		const options = String(req.body.options ?? '').split('\n').map((option) => text(option)).filter(Boolean);

		if (!question || options.length < 2 || options.length > 8) {
			return done(res, false);
		}

		data.poll = { id: crypto.randomUUID(), question, options, votes: options.map(() => 0), voters: [] };
		save(res);
	});

	router.post('/crowd/poll/delete', requireAdmin, (req, res) => {
		data.poll = null;
		save(res);
	});

	// One vote per address.
	router.post('/crowd/vote', (req, res) => {
		const { poll } = data;
		const option = Number(req.body.option);

		if (!poll || poll.id !== req.body.poll || !(option in poll.options) || poll.voters.includes(req.ip)) {
			return done(res, false);
		}

		poll.votes[option] += 1;
		poll.voters.push(req.ip);
		save(res);
	});

	router.post('/crowd/photo', limit, receiveImage, (req, res) => {
		const pending = data.photos.filter((photo) => !photo.approved).length;
		const file = pending < 50 && data.photos.length < 200 ? saveImage(uploadDir, req.file) : null;

		if (!file) {
			return done(res, false);
		}

		data.photos.push({ file, caption: text(req.body?.caption), approved: false });
		save(res);
	});

	router.post('/crowd/photo/approve', requireAdmin, (req, res) => {
		const photo = data.photos.find((item) => item.file === req.body.file);

		if (!photo) {
			return done(res, false);
		}

		photo.approved = true;
		save(res);
	});

	router.post('/crowd/photo/delete', requireAdmin, (req, res) => {
		const index = data.photos.findIndex((item) => item.file === req.body.file);

		if (index === -1) {
			return done(res, false);
		}

		deleteImage(uploadDir, data.photos.splice(index, 1)[0].file);
		save(res);
	});

	router.post('/crowd/draw/join', limit, (req, res) => {
		const name = text(req.body.name, 30);
		const taken = data.draw.entrants.some((entrant) => entrant.toLowerCase() === name.toLowerCase());

		if (!name || taken || data.draw.entrants.length >= 500) {
			return done(res, false);
		}

		data.draw.entrants.push(name);
		save(res);
	});

	router.post('/crowd/draw/run', requireAdmin, (req, res) => {
		const { entrants } = data.draw;

		if (!entrants.length) {
			return done(res, false);
		}

		const winner = entrants[crypto.randomInt(entrants.length)];
		data.draw.result = {
			id: crypto.randomUUID(),
			winner,
			names: entrants.slice(0, 40),
			sound: ctx.settings.sound
		};
		if (req.body.remove === '1') {
			data.draw.entrants = entrants.filter((name) => name !== winner);
		}
		ctx.events.emit('winner', winner);
		save(res);
	});

	router.post('/crowd/draw/clear', requireAdmin, (req, res) => {
		data.draw.result = null;
		if (req.body.entrants === '1') {
			data.draw.entrants = [];
		}
		save(res);
	});
}

module.exports = {
	name: 'crowd',
	title: 'Crowd',
	description: 'Polls, photo wall and prize draw.',
	views: { poll: 'Poll', photos: 'Photo wall' },
	register,
	snapshot: (data) => ({
		poll: data.poll && { question: data.poll.question, options: data.poll.options, votes: data.poll.votes },
		photos: data.photos.filter((photo) => photo.approved).map(({ file, caption }) => ({ file, caption })),
		draw: data.draw.result
	}),
	onToggle: (ctx) => ctx.board.update()
};
