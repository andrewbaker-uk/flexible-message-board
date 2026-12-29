// Single-elimination bracket. rounds[r][m] = { teams: [a, b], winner: null | 0 | 1 }.
function createBracket(title, names) {
	const size = 2 ** Math.ceil(Math.log2(names.length));
	const byes = size - names.length;
	const queue = [...names];
	// Byes go to the first teams listed, one per match.
	const first = Array.from({ length: size / 2 }, (_, i) => ({
		teams: [queue.shift(), i < byes ? null : queue.shift()],
		winner: null
	}));
	const rounds = [first];

	for (let count = size / 4; count >= 1; count /= 2) {
		rounds.push(Array.from({ length: count }, () => ({ teams: [null, null], winner: null })));
	}

	const bracket = { title, rounds };
	first.forEach((match, i) => i < byes && setWinner(bracket, 0, i, 0));

	return bracket;
}

// Records a result and moves the winner on, clearing any later results that depended on it.
function setWinner(bracket, round, index, side) {
	const match = bracket.rounds[round]?.[index];

	if (!match || !match.teams[side]) {
		return false;
	}

	// Outside the first round, both teams must be known.
	if (round > 0 && !match.teams[1 - side]) {
		return false;
	}

	match.winner = side;

	let name = match.teams[side];
	for (let r = round + 1, i = index; r < bracket.rounds.length; r++, i >>= 1) {
		const next = bracket.rounds[r][i >> 1];
		if (next.teams[i % 2] === name) {
			break;
		}
		next.teams[i % 2] = name;
		next.winner = null;
		name = null;
	}

	return true;
}

module.exports = { createBracket, setWinner };
