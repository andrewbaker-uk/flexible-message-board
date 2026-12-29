const { integration } = require('../integration');

function register(ctx, router) {
	const { board } = ctx;

	integration(ctx, router, {
		name: 'twitch',
		title: 'Twitch',
		intro: 'Shows a live channel, muted. Twitch only plays when the screen is opened at localhost or over HTTPS. Give one screen the Twitch view on the Screens page, so the stream isn\'t interrupted by other slides.',
		fields: [{ key: 'channel', label: 'Channel name', check: (value) => (/^\w{3,25}$/.test(value) ? value : null) }],
		onSave: ({ channel }) => {
			board.data.twitch = channel;
			board.update();
		}
	});
}

module.exports = {
	name: 'twitch',
	title: 'Twitch',
	description: 'Put a live stream on a screen.',
	defaultEnabled: false,
	adminOnly: true,
	views: { twitch: 'Twitch stream' },
	register,
	snapshot: (data) => ({ twitch: data.twitch ?? '' }),
	onToggle: (ctx) => ctx.board.update()
};
