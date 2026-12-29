const { parseCalendar } = require('../ical');
const { integration, request } = require('../integration');

const month = 30 * 24 * 60 * 60 * 1000;

function register(ctx, router) {
	const { board } = ctx;

	const { values } = integration(ctx, router, {
		name: 'calendar',
		title: 'Calendar feed',
		intro: 'Adds events from a calendar (iCal) address to the timetable. Repeating events aren\'t supported.',
		fields: [{ key: 'url', label: 'Calendar address (.ics)', secret: true,
			check: (value) => (/^(https?|webcal):\/\/\S+$/.test(value) ? value.replace(/^webcal:/, 'https:') : null) }],
		actions: { refresh: { label: 'Refresh now', run: () => update(values) } },
		status: () => (board.data.calendar ?? []).map((entry) => `${new Date(entry.start).toISOString().slice(0, 16).replace('T', ' ')} UTC: ${entry.title}`),
		onSave: (current) => {
			if (!current.url) {
				board.data.calendar = [];
				board.update();
			}
		},
		every: 10 * 60 * 1000,
		run: update
	});

	async function update({ url }) {
		if (!url) {
			return false;
		}

		const text = await (await request(ctx.fetch, url, 'The calendar')).text();

		if (text.length > 2_000_000 || !text.includes('BEGIN:VCALENDAR')) {
			throw new Error('That address didn\'t return a calendar of up to 2 MB.');
		}

		const now = Date.now();
		board.data.calendar = parseCalendar(text)
			.filter((entry) => entry.end > now && entry.start < now + month)
			.sort((a, b) => a.start - b.start)
			.slice(0, 50);
		board.update();
	}
}

module.exports = {
	name: 'calendar',
	title: 'Calendar',
	description: 'Fill the timetable from a calendar feed.',
	defaultEnabled: false,
	requires: ['event'],
	adminOnly: true,
	register,
	snapshot: (data, current) => ({ timetable: [...current.timetable, ...(data.calendar ?? [])].sort((a, b) => a.start - b.start) }),
	onToggle: (ctx) => ctx.board.update()
};
