// Both bracket services are reduced to the same shape:
// { title, rounds: [{ name, matches: [{ teams: [a, b], scores: [x, y], winner: 0 | 1 | null }] }] }

// Keeps what fits on a screen: from the first round still being played, up to three rounds.
function currentRounds(rounds) {
	const open = rounds.findIndex((round) => round.matches.some((match) => match.winner === null));
	const start = Math.max(0, Math.min(open === -1 ? rounds.length : open, rounds.length - 3));

	return rounds.slice(start, start + 3).map((round) => {
		// In a big round, show unfinished matches first.
		const matches = [...round.matches].sort((a, b) => (a.winner !== null) - (b.winner !== null));
		return { name: round.name, matches: matches.slice(0, 6) };
	});
}

module.exports = { currentRounds };
