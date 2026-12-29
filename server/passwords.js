const crypto = require('node:crypto');

function hashPassword(password) {
	const salt = crypto.randomBytes(16).toString('hex');
	const hash = crypto.scryptSync(password, salt, 64).toString('hex');

	return `scrypt:${salt}:${hash}`;
}

// Also accepts the HMAC-SHA512 hashes (with a separate salt) written by version 2.
function verifyPassword(password, stored, legacySalt) {
	const [scheme, salt, hash] = stored.split(':');
	const expected = Buffer.from(scheme === 'scrypt' ? hash : stored, 'hex');
	const actual = scheme === 'scrypt'
		? crypto.scryptSync(password, salt, 64)
		: crypto.createHmac('sha512', legacySalt ?? '').update(password).digest();

	return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

module.exports = { hashPassword, verifyPassword };
