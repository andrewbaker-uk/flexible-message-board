const { integration, request } = require('../integration');

function register(ctx, router) {
	const send = async (values, event, text) => {
		if (!values.url) {
			throw new Error('Enter a webhook address first.');
		}
		await request(ctx.fetch, values.url, 'Your webhook', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ event, text })
		});
	};

	const { values } = integration(ctx, router, {
		name: 'homeautomation',
		title: 'Home automation',
		intro: 'Calls a webhook, such as a Home Assistant automation, so lights can react. It sends "event" (announcement, countdown, winner or champion) and "text".',
		fields: [{ key: 'url', label: 'Webhook address', secret: true, check: (value) => (/^https?:\/\/\S+$/.test(value) ? value : null) }],
		actions: { test: { label: 'Send test', run: (current) => send(current, 'test', 'Test from the message board') } }
	});

	const forward = (event) => (payload) => {
		if (ctx.enabled('homeautomation') && values.url) {
			const text = typeof payload === 'string' ? payload : `${payload.name} won ${payload.title}`;
			send(values, event, text).catch((err) => console.log('Home automation: ' + err.message));
		}
	};

	for (const event of ['announcement', 'countdown', 'winner', 'champion']) {
		ctx.events.on(event, forward(event));
	}
}

module.exports = { name: 'homeautomation', title: 'Home automation', description: 'Tell lights and other devices when something happens.', defaultEnabled: false, adminOnly: true, register };
