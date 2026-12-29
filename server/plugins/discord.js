const { integration, request } = require('../integration');

const api = 'https://discord.com/api/v10';

function register(ctx, router) {
	let lastId = null;
	let channel = '';

	const post = async (values, content) => {
		if (!values.webhook) {
			throw new Error('Enter a webhook address first.');
		}
		await request(ctx.fetch, values.webhook, 'Discord', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			// Never let text from the board ping people.
			body: JSON.stringify({ content: content.slice(0, 2000), allowed_mentions: { parse: [] } })
		});
	};

	// Runs a command from the channel, if its author is on the list.
	function obey(message, admins) {
		const [, command, text = ''] = message.content.match(/^!(\w+)(?:\s+([\s\S]+))?$/) ?? [];

		if (!admins.includes(message.author?.id)) {
			return;
		}

		if (command === 'announce' && text && ctx.enabled('event')) {
			ctx.actions.announce(text);
		} else if (command === 'clear' && ctx.enabled('event')) {
			ctx.actions.announce('');
		} else if (command === 'shoutout' && text && ctx.enabled('shoutout')) {
			ctx.actions.shoutout(text);
		}
	}

	async function readCommands({ botToken, channelId, admins }) {
		if (!botToken || !channelId || !admins) {
			return false;
		}

		if (channel !== channelId) {
			channel = channelId;
			lastId = null;
		}

		const query = lastId ? `after=${lastId}&limit=50` : 'limit=1';
		const response = await request(ctx.fetch, `${api}/channels/${channelId}/messages?${query}`, 'Discord',
			{ headers: { Authorization: `Bot ${botToken}` } });
		// Discord lists the newest first.
		const messages = (await response.json()).reverse();

		// The first look only notes where the channel is up to, so old commands aren't repeated.
		if (lastId) {
			messages.forEach((message) => obey(message, admins.split(',')));
		}
		lastId = messages.at(-1)?.id ?? lastId ?? '0';
	}

	const { values } = integration(ctx, router, {
		name: 'discord',
		title: 'Discord',
		intro: 'Posts announcements and winners to a channel, and takes the commands !announce, !clear and !shoutout from people you list.',
		fields: [
			{ key: 'webhook', label: 'Channel webhook address (to post messages)', secret: true,
				check: (value) => (/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(value) ? value : null) },
			{ key: 'botToken', label: 'Bot token (to take commands)', secret: true },
			{ key: 'channelId', label: 'Channel ID to take commands from', check: (value) => (/^\d{5,25}$/.test(value) ? value : null) },
			{ key: 'admins', label: 'Discord user IDs allowed to command, separated by commas',
				check: (value) => (/^\d{5,25}(\s*,\s*\d{5,25})*$/.test(value) ? value.replace(/\s/g, '') : null) }
		],
		actions: { test: { label: 'Send test message', run: (current) => post(current, 'The message board is connected.') } },
		every: 5000,
		run: readCommands,
		// Commands sent while switched off are ignored, not saved up.
		onDisable: () => {
			lastId = null;
		}
	});

	const tell = (content) => {
		if (ctx.enabled('discord') && values.webhook) {
			post(values, content).catch((err) => console.log('Discord: ' + err.message));
		}
	};

	ctx.events.on('announcement', (text) => tell(`📢 ${text}`));
	ctx.events.on('winner', (name) => tell(`🎉 Prize draw winner: ${name}`));
	ctx.events.on('champion', ({ name, title }) => tell(`🏆 ${name} won ${title}`));
}

module.exports = { name: 'discord', title: 'Discord', description: 'Post to Discord and take commands from it.', defaultEnabled: false, adminOnly: true, register };
