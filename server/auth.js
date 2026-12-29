function requireAdmin(req, res, next) {
	if (req.session.adminPermission) {
		return next();
	}

	res.status(403).send('Admin permission needed. Log in at <a href="/control">/control</a>.');
}

module.exports = { requireAdmin };
