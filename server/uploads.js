const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

// The type comes from the file's first bytes, never from what the browser claims.
const signatures = {
	jpg: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
	png: (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
	gif: (b) => b.subarray(0, 4).toString() === 'GIF8',
	webp: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'
};

const receiveImage = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 5 }
}).single('image');

// Returns the new file name, or null if the data isn't a supported image.
function saveImage(dir, file) {
	const type = file && Object.keys(signatures).find((name) => signatures[name](file.buffer));

	if (!type) {
		return null;
	}

	const name = `${crypto.randomUUID()}.${type}`;
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, name), file.buffer);

	return name;
}

function deleteImage(dir, name) {
	fs.rmSync(path.join(dir, path.basename(name)), { force: true });
}

module.exports = { receiveImage, saveImage, deleteImage };
