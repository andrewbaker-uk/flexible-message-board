// Event state that isn't part of the slide rotation. Saved to data.json and mirrored to screens.
// What screens see when the plugin that owns a value is switched off.
const nothing = {
	timers: [],
	timetable: [],
	showNowNext: false,
	announcement: null,
	qr: { url: '', image: '', show: false },
	bracket: null,
	servers: [],
	leaderboard: [],
	lfg: [],
	poll: null,
	photos: [],
	draw: null,
	pins: {}
};

function createBoard({ config, io, activePlugins }) {
	const data = {
		timers: [],
		scheduled: [],
		timetable: [],
		showNowNext: false,
		announcement: null,
		qr: { url: '', image: '', show: false },
		bracket: null,
		servers: [],
		leaderboard: [],
		lfg: [],
		poll: null,
		photos: [],
		images: [],
		draw: { entrants: [], result: null },
		pins: {},
		shoutoutQueue: [],
		...config.readData()
	};

	// Built only from what enabled plugins choose to publish.
	const snapshot = () => activePlugins().reduce(
		(current, plugin) => Object.assign(current, plugin.snapshot?.(data, current)),
		{ ...nothing, views: Object.assign({}, ...activePlugins().map((plugin) => plugin.views)) });

	return {
		data,
		snapshot,
		update() {
			config.saveData(data);
			io.emit('board', snapshot());
		}
	};
}

module.exports = { createBoard };
