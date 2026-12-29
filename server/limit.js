// Per-address rate limit for forms that anyone on the network can post to.
function rateLimit({ max = 5, windowMs = 60_000 } = {}) {
	const hits = new Map();

	return (req, res, next) => {
		if (req.session.adminPermission) {
			return next();
		}

		const now = Date.now();
		const recent = (hits.get(req.ip) ?? []).filter((time) => now - time < windowMs);

		if (recent.length >= max) {
			return res.status(429).send('Too many requests. Wait a minute, then try again.');
		}

		hits.set(req.ip, [...recent, now]);
		next();
	};
}

module.exports = { rateLimit };
