const fs = require('node:fs');
const path = require('node:path');
const { hashPassword } = require('./passwords');

const soundDir = path.join(__dirname, '../public/sounds');

// CONFIG_DIR wins; otherwise the legacy locations are searched as before.
function findConfigDir() {
	if (process.env.CONFIG_DIR) {
		return process.env.CONFIG_DIR;
	}

	const candidates = ['/etc/fmb', 'c:/programdata/fmb', path.join(__dirname, 'configuration')];

	return candidates.find((dir) => fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) ?? '.';
}

function createConfig(dir = findConfigDir()) {
	const filePath = (name) => path.join(dir, name);

	function readJson(name, fallback) {
		try {
			return JSON.parse(fs.readFileSync(filePath(name), 'utf8'));
		} catch (err) {
			if (err.code === 'ENOENT') {
				return fallback;
			}
			// Never carry on with defaults over a damaged file: the next save would overwrite it.
			throw new Error(`Could not read ${filePath(name)}: ${err.message}`);
		}
	}

	// Write to a temporary file and rename, so a crash can't leave a half-written file.
	function writeJson(name, content) {
		const target = filePath(name);
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(`${target}.tmp`, JSON.stringify(content, null, 4));
		fs.renameSync(`${target}.tmp`, target);
	}

	function readSettings() {
		const stored = readJson('settings.json', {});
		const settings = {
			port: 1337,
			expiryCheckInterval: 5,
			slideExpire: 0,
			slideDisplay: 15,
			layout: 'fullscreen',
			sound: '204424__jaraxe__alarm-3.wav',
			resolution: { x: 1920, y: 1080 },
			theme: { name: 'classic', accent: '', background: '' },
			...stored
		};

		if (settings.adminPassword === undefined) {
			settings.adminPassword = hashPassword(process.env.ADMIN_PASSWORD || '123');
			delete settings.salt;
			writeJson('settings.json', settings);
		}

		settings.availableSounds = [...fs.readdirSync(soundDir), 'nosound'];

		return settings;
	}

	return {
		dir,
		readSettings,
		saveSettings({ availableSounds, ...settings }) {
			writeJson('settings.json', settings);
		},
		readData: () => readJson('data.json', {}),
		saveData: (data) => writeJson('data.json', data),
		readMessages: () => readJson('messages.json', []),
		saveMessages: (messages) => writeJson('messages.json', messages)
	};
}

module.exports = { createConfig };
