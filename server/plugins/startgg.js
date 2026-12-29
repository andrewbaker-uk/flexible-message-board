const { integration, request } = require('../integration');
const { currentRounds } = require('../onlineBracket');

const query = `query Bracket($slug: String!) {
	event(slug: $slug) {
		name
		tournament { name }
		sets(page: 1, perPage: 60, sortType: STANDARD) {
			nodes { fullRoundText round winnerId slots { entrant { id name } standing { stats { score { value } } } } }
		}
	}
}`;

function toBracket(event) {
	const rounds = new Map();

	for (const set of event.sets.nodes) {
		const teams = set.slots.map((slot) => slot.entrant?.name ?? null);
		const winner = set.slots.findIndex((slot) => set.winnerId && slot.entrant?.id === set.winnerId);
		const key = set.round;

		rounds.set(key, rounds.get(key) ?? { name: set.fullRoundText, matches: [] });
		rounds.get(key).matches.push({
			teams,
			scores: set.slots.map((slot) => slot.standing?.stats?.score?.value ?? null),
			winner: winner === -1 ? null : winner
		});
	}

	// Winners' rounds count up from 1, and losers' rounds down from -1.
	const order = [...rounds.keys()].sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);

	return { title: `${event.tournament.name}: ${event.name}`, rounds: currentRounds(order.map((key) => rounds.get(key))) };
}

function register(ctx, router) {
	const { board } = ctx;

	integration(ctx, router, {
		name: 'startgg',
		title: 'start.gg',
		intro: 'Shows a start.gg event\'s current rounds. Create a token under Developer Settings in your start.gg profile.',
		fields: [
			{ key: 'token', label: 'API token', secret: true },
			{ key: 'event', label: 'Event address', placeholder: 'https://www.start.gg/tournament/name/event/name',
				check: (value) => value.match(/tournament\/[\w-]+\/events?\/[\w-]+/)?.[0].replace('/events/', '/event/') ?? null }
		],
		onSave: () => {
			board.data.startgg = null;
			board.update();
		},
		every: 60_000,
		async run({ token, event }) {
			if (!token || !event) {
				return false;
			}

			const response = await request(ctx.fetch, 'https://api.start.gg/gql/alpha', 'start.gg', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
				body: JSON.stringify({ query, variables: { slug: event } })
			});
			const body = await response.json();

			if (!body.data?.event) {
				throw new Error(body.errors?.[0]?.message ?? 'start.gg didn\'t find that event.');
			}

			board.data.startgg = toBracket(body.data.event);
			board.update();
		}
	});
}

module.exports = {
	name: 'startgg',
	title: 'start.gg',
	description: 'Show a live start.gg bracket.',
	defaultEnabled: false,
	adminOnly: true,
	views: { startgg: 'start.gg bracket' },
	register,
	snapshot: (data) => ({ startgg: data.startgg ?? null }),
	onToggle: (ctx) => ctx.board.update()
};
