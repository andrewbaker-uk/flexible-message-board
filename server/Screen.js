const { randomUUID } = require('node:crypto');

/**
 * Holds the slide rotation and pushes changes to connected screens.
 *
 * Priorities: 1 = immediately, 2 = next, 3 = end of queue.
 */
class Screen {
	constructor({ io, settings, config }) {
		this.io = io;
		this.settings = settings;
		this.config = config;
		this.messages = [];
		this.currentMessage = null;
		this.visible = () => true;
		this.messageTimer = undefined;
		this.expiryTimer = setInterval(() => this.removeExpiredMessages(), (settings.expiryCheckInterval || 5) * 1000);
	}

	load() {
		for (const message of this.config.readMessages()) {
			this.insert(message);
		}
		this.showNext();
	}

	stop() {
		clearInterval(this.expiryTimer);
		clearTimeout(this.messageTimer);
	}

	insert(message) {
		message.id ||= randomUUID();
		message.addedTimestamp ||= Date.now();
		message.added ||= new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });

		if (message.priority === 1 || message.priority === 2) {
			this.messages.splice(this.messages.indexOf(this.currentMessage) + 1, 0, message);
		} else {
			this.messages.push(message);
		}
	}

	addMessage(message) {
		this.insert(message);

		if (message.priority === 1 || this.currentMessage === null) {
			this.showNext();
		}

		this.save();
	}

	// Advance to the message after the current one and start its timer.
	showNext(position = this.messages.indexOf(this.currentMessage) + 1) {
		clearTimeout(this.messageTimer);
		const { length } = this.messages;
		const ordered = this.messages.map((_, i) => this.messages[(position + i) % length]);
		this.currentMessage = ordered.find((message) => this.visible(message)) ?? null;
		this.io.emit('message', { message: this.currentMessage });

		// Messages without a delay (videos) stay up until a screen reports that they finished.
		if (this.currentMessage?.delay > 0) {
			this.messageTimer = setTimeout(() => this.showNext(), this.currentMessage.delay * 1000);
		}
	}

	// Put the listed messages in the given order, using the places they already occupy.
	reorder(ids) {
		const moved = ids.map((id) => this.findMessageById(id)).filter(Boolean);
		const places = moved.map((message) => this.messages.indexOf(message)).sort((a, b) => a - b);

		places.forEach((place, i) => {
			this.messages[place] = moved[i];
		});
		this.save();
	}

	findMessageById(id) {
		return this.messages.find((message) => message.id === id);
	}

	removeMessage(message) {
		const index = this.messages.indexOf(message);

		if (index === -1) {
			return false;
		}

		this.messages.splice(index, 1);

		if (message === this.currentMessage) {
			this.showNext(index);
		}

		this.save();

		return true;
	}

	removeExpiredMessages(now = Date.now()) {
		const expired = this.messages.filter((m) => m.expire > 0 && m.addedTimestamp + m.expire * 1000 <= now);

		expired.forEach((message) => this.removeMessage(message));
	}

	// Only permanent slides survive a restart.
	save() {
		this.config.saveMessages(this.messages.filter((m) => m.expire === 0 || m.expire === null));
	}

	updateSettings() {
		this.config.saveSettings(this.settings);
		this.io.emit('settings', { settings: publicSettings(this.settings) });
	}
}

// Screens are unauthenticated, so they only receive what they need to render.
function publicSettings({ layout, sound, resolution, theme }) {
	return { layout, sound, resolution, theme };
}

module.exports = { Screen, publicSettings };
