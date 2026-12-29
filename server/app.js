#!/usr/bin/env node
const { createServer } = require('./createServer');

const server = createServer();
const port = process.env.PORT || server.settings.port;

server.httpServer.listen(port, () => {
	console.log(`Server started on port ${port}; configuration in ${server.config.dir}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, () => server.close().then(() => process.exit(0)));
}
