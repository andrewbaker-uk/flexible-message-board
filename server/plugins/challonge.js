const { integration, request } = require('../integration');
const { currentRounds } = require('../onlineBracket');

function toBracket(tournament) {
	const names = new Map();
	for (const { participant } of tournament.participants) {
		const name = participant.display_name || participant.name;
		names.set(participant.id, name);
		// Group stages refer to players by a second set of numbers.
		participant.group_player_ids?.forEach((id) => names.set(id, name));
	}

	const rounds = new Map();
	for (const { match } of tournament.matches) {
		const ids = [match.player1_id, match.player2_id];
		const winner = match.winner_id ? ids.indexOf(match.winner_id) : -1;
		const [, a = null, b = null] = String(match.scores_csv ?? '').match(/^(-?\d+)-(-?\d+)/) ?? [];

		rounds.set(match.round, rounds.get(match.round) ?? []);
		rounds.get(match.round).push({
			teams: ids.map((id) => names.get(id) ?? null),
			scores: [a, b],
			winner: winner === -1 ? null : winner
		});
	}

	const order = [...rounds.keys()].sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);

	return {
		title: tournament.name,
		rounds: currentRounds(order.map((round) => ({
			name: round < 0 ? `Losers round ${-round}` : `Round ${round}`,
			matches: rounds.get(round)
		})))
	};
}

function register(ctx, router) {
	const { board } = ctx;

	integration(ctx, router, {
		name: 'challonge',
		title: 'Challonge',
		intro: 'Shows a Challonge tournament\'s current rounds. Uses the older Challonge API (version 1) with your API key.',
		fields: [
			{ key: 'apiKey', label: 'API key', secret: true },
			{ key: 'tournament', label: 'Tournament address', placeholder: 'https://challonge.com/your-tournament', check: (value) => {
				// A community's tournaments are addressed as community-name.
				const match = value.match(/^(?:https?:\/\/(?:([\w-]+)\.)?challonge\.com\/)?(?:[a-z]{2}\/)?([\w-]+)\/?$/);
				if (!match) {
					return null;
				}
				return match[1] && match[1] !== 'www' ? `${match[1]}-${match[2]}` : match[2];
			} }
		],
		onSave: () => {
			board.data.challonge = null;
			board.update();
		},
		every: 60_000,
		async run({ apiKey, tournament }) {
			if (!apiKey || !tournament) {
				return false;
			}

			const parameters = new URLSearchParams({ api_key: apiKey, include_participants: '1', include_matches: '1' });
			const response = await request(ctx.fetch,
				`https://api.challonge.com/v1/tournaments/${tournament}.json?${parameters}`, 'Challonge');

			board.data.challonge = toBracket((await response.json()).tournament);
			board.update();
		}
	});
}

module.exports = {
	name: 'challonge',
	title: 'Challonge',
	description: 'Show a live Challonge bracket.',
	defaultEnabled: false,
	adminOnly: true,
	views: { challonge: 'Challonge bracket' },
	register,
	snapshot: (data) => ({ challonge: data.challonge ?? null }),
	onToggle: (ctx) => ctx.board.update()
};
