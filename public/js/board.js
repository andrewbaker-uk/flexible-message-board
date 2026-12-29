// Draws everything on the screen that isn't a slide. All text is inserted as text, never as HTML.
window.boardView = (function() {
	let data = null;
	let screenName = '';
	let announcementId = null;
	let drawId = null;
	let spin = null;

	const el = (tag, className, text) => {
		const node = $(`<${tag}>`);
		if (className) node.addClass(className);
		if (text !== undefined) node.text(text);
		return node;
	};
	const clock = (time) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	const table = (rows) => el('table').append(rows.map((cells) => el('tr').append(cells.map((cell) => el('td', null, cell)))));

	const views = {
		timetable: ['Timetable', () => table(data.timetable.filter((e) => e.end > Date.now()).slice(0, 10)
			.map((e) => [`${clock(e.start)} to ${clock(e.end)}`, e.title]))],
		leaderboard: ['Leaderboard', () => table(data.leaderboard.slice(0, 10)
			.map((row, i) => [i + 1, row.name, row.points]))],
		servers: ['Game servers', () => table(data.servers.map((s) => [
			s.online ? '●' : '○', s.name, s.address, s.online ? (s.map ?? 'Online') : 'Offline',
			s.maxPlayers === undefined ? '' : `${s.players}/${s.maxPlayers}`
		]))],
		lfg: ['Looking for players', () => table(data.lfg.slice(-10).map((p) => [p.player, p.game, p.note]))],
		poll: ['Vote now', () => {
			if (!data.poll) return el('p', null, 'No poll is open.');
			const total = data.poll.votes.reduce((a, b) => a + b, 0) || 1;
			return el('div').append(el('h3', null, data.poll.question), data.poll.options.map((option, i) =>
				el('div', 'bar').append(
					el('span', 'fill').css('width', `${100 * data.poll.votes[i] / total}%`),
					el('span', 'label', `${option}: ${data.poll.votes[i]}`))));
		}],
		photos: ['Photo wall', () => el('div', 'photos').append(data.photos.slice(-12).map((p) =>
			el('figure').append(el('img').attr('src', `/uploads/${p.file}`), el('figcaption', null, p.caption))))],
		steam: ['Steam', () => {
			const group = data.steam;
			if (!group) return el('p', null, 'No Steam group is linked.');
			const summary = el('p', null, `${group.online} online · ${group.inGame} in a game · ${group.memberCount} members`);
			if (!group.hasPlayers) return summary;
			if (!group.games.length) return el('div').append(summary, el('p', null, 'Nobody is in a game right now.'));
			return el('div').append(summary, table(group.games.slice(0, 7).map((game) => [
				game.name, game.players.length,
				game.players.slice(0, 5).join(', ') + (game.players.length > 5 ? ` and ${game.players.length - 5} more` : '')
			])));
		}],
		twitch: ['', () => {
			if (!data.twitch) return el('p', null, 'No Twitch channel is set.');
			const query = new URLSearchParams({ channel: data.twitch, parent: window.location.hostname, muted: 'true' });
			return el('iframe', 'stream').attr({ src: `https://player.twitch.tv/?${query}`, allow: 'autoplay; fullscreen' });
		}],
		startgg: ['start.gg', () => online(data.startgg)],
		challonge: ['Challonge', () => online(data.challonge)],
		steamextrasgames: ['Games we have in common', () => {
			if (!data.steamgames?.games.length) return el('p', null, 'No games to show yet.');
			return table(data.steamgames.games.slice(0, 8).map((g) => [g.name, `${g.count} of ${data.steamgames.checked}`]));
		}],
		steamextrasnews: ['Group announcements', () => (data.steamnews?.length
			? table(data.steamnews.map((n) => [n.date ? new Date(n.date).toLocaleDateString() : '', n.title]))
			: el('p', null, 'No announcements.'))],
		bracket: ['Tournament', () => {
			if (!data.bracket) return el('p', null, 'No tournament is running.');
			return el('div', 'bracket').append(data.bracket.rounds.map((round) =>
				el('div', 'round').append(round.map((match) =>
					el('div', 'match').append(match.teams.map((team, side) =>
						el('div', match.winner === side ? 'team won' : 'team', team ?? '–')))))));
		}]
	};

	// A bracket from start.gg or Challonge.
	const online = (bracket) => (bracket
		? el('div', 'bracket').append(bracket.rounds.map((round) => el('div', 'round').append(
			el('h4', null, round.name),
			round.matches.map((match) => el('div', 'match').append(match.teams.map((team, side) =>
				el('div', match.winner === side ? 'team won' : 'team',
					`${team ?? '–'}${match.scores[side] === null ? '' : `  ${match.scores[side]}`}`)))))))
		: el('p', null, 'No bracket is linked.'));

	// Changes only when what a view shows changes, so streams aren't restarted needlessly.
	const sources = {
		timetable: ['timetable'], bracket: ['bracket'], servers: ['servers'], leaderboard: ['leaderboard'], lfg: ['lfg'],
		poll: ['poll'], photos: ['photos'], steam: ['steam'], twitch: ['twitch'], startgg: ['startgg'],
		challonge: ['challonge'], steamextrasgames: ['steamgames'], steamextrasnews: ['steamnews']
	};
	const signature = (name) => name + JSON.stringify((sources[name] ?? []).map((key) => data?.[key]));

	function render(name) {
		const [title, body] = views[name] ?? ['', () => null];
		if (!data) return el('div', 'view');
		const heading = (['startgg', 'challonge'].includes(name) && data[name]?.title)
			|| (name === 'bracket' && data.bracket?.title) || (name === 'steam' && data.steam?.name) || title;
		const logo = name === 'steam' && data.steam?.avatar ? el('img', 'logo').attr('src', data.steam.avatar) : null;
		const view = el('div', `view ${name}`).attr('data-signature', signature(name));
		return view.append(logo, heading ? el('h2', null, heading) : null, body());
	}

	function remaining(end) {
		const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
		const pad = (n) => String(n).padStart(2, '0');
		return (s >= 3600 ? `${Math.floor(s / 3600)}:` : '') + `${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
	}

	function drawBar() {
		const items = data.timers.map((t) => `${t.label}: ${remaining(t.end)}`);

		if (data.showNowNext) {
			const now = Date.now();
			const current = data.timetable.find((e) => e.start <= now && e.end > now);
			const next = data.timetable.find((e) => e.start > now);
			if (current) items.push(`Now: ${current.title}`);
			if (next) items.push(`Next: ${next.title} at ${clock(next.start)}`);
		}

		$('body').toggleClass('has-bar', items.length > 0);
		$('#bar').toggle(items.length > 0).empty().append(items.map((item) => el('span', null, item)));
	}

	const alarm = (sound) => {
		if (sound !== 'nosound') window.state.sound.play();
	};

	function drawTakeover() {
		const box = $('#takeover');
		const { announcement, draw } = data;

		if (announcement) {
			box.show().empty().append(el('div', 'announcement', announcement.text));
			if (announcement.id !== announcementId) alarm(announcement.sound);
			announcementId = announcement.id;
			drawId = null;
			clearInterval(spin);
			return;
		}

		if (!draw) {
			clearInterval(spin);
			drawId = null;
			box.hide();
			return;
		}

		if (draw.id === drawId) return;

		drawId = draw.id;
		clearInterval(spin);
		const name = el('div', 'winner');
		box.show().empty().append(el('div', 'announcement', 'Prize draw'), name);

		let ticks = 0;
		spin = setInterval(() => {
			ticks += 1;
			if (ticks < 50) {
				name.text(draw.names[ticks % draw.names.length]);
				return;
			}
			clearInterval(spin);
			name.text(draw.winner).addClass('won');
			alarm(draw.sound);
		}, 100);
	}

	setInterval(() => data && drawBar(), 500);

	return {
		render,
		isCurrent: (element, name) => element.attr('data-signature') === signature(name),
		available: (name) => Object.hasOwn(data?.views ?? {}, name),
		pinned: () => (data && Object.hasOwn(data.pins, screenName) && Object.hasOwn(data.views, data.pins[screenName])
			? data.pins[screenName] : null),
		update(next, name) {
			data = next;
			screenName = name;

			if (!$('#bar').length) {
				$('body').append(el('div').attr('id', 'bar'), el('div').attr('id', 'qr'), el('div').attr('id', 'takeover').hide());
			}

			$('#qr').toggle(Boolean(data.qr.show && data.qr.image)).empty()
				.append(el('img').attr('src', data.qr.image), el('div', null, data.qr.url));
			$('body').toggleClass('has-qr', Boolean(data.qr.show && data.qr.image));
			drawBar();
			drawTakeover();
		}
	};
})();
