// A small reader for calendar feeds: single events only, not repeating ones.
const unescapeText = (value) => value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');

// How far the zone's clock is ahead of UTC at that moment, in milliseconds.
function zoneOffset(time, zone) {
	const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
		timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
		hour: 'numeric', minute: 'numeric', second: 'numeric'
	}).formatToParts(time).map((part) => [part.type, Number(part.value)]));

	return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - time;
}

function parseTime(parameters, value) {
	const match = value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/);

	if (!match) {
		return null;
	}

	const [, year, month, day, hour = 0, minute = 0, second = 0, utc] = match;
	const wall = Date.UTC(year, month - 1, day, hour, minute, second);
	const zone = parameters.match(/TZID="?([^";:]+)/)?.[1];

	if (utc) {
		return wall;
	}

	if (zone) {
		try {
			return wall - zoneOffset(wall - zoneOffset(wall, zone), zone);
		} catch {
			// An unknown zone name falls through to the server's own time.
		}
	}

	return new Date(year, month - 1, day, hour, minute, second).getTime();
}

function parseCalendar(text) {
	const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
	const events = [];
	let event = null;

	for (const line of lines) {
		if (line === 'BEGIN:VEVENT') {
			event = {};
		} else if (line === 'END:VEVENT') {
			if (event?.title && event.start) {
				events.push({ title: event.title, start: event.start, end: event.end ?? event.start + 3_600_000 });
			}
			event = null;
		} else if (event) {
			const [, key, parameters, value] = line.match(/^([A-Z-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/) ?? [];

			if (key === 'SUMMARY') {
				event.title = unescapeText(value).slice(0, 80);
			} else if (key === 'DTSTART') {
				event.start = parseTime(parameters, value);
			} else if (key === 'DTEND') {
				event.end = parseTime(parameters, value);
			}
		}
	}

	return events;
}

module.exports = { parseCalendar };
