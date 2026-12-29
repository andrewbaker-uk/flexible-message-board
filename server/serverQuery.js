const dgram = require('node:dgram');
const net = require('node:net');

const header = Buffer.from([0xff, 0xff, 0xff, 0xff]);
const infoRequest = Buffer.concat([header, Buffer.from('TSource Engine Query\0')]);

function parseInfo(reply) {
	let offset = 6; // header, type and protocol version
	const readString = () => {
		const end = reply.indexOf(0, offset);
		const value = reply.toString('utf8', offset, end);
		offset = end + 1;
		return value;
	};
	const [, map] = [readString(), readString(), readString(), readString()];
	offset += 2; // application ID

	return { online: true, map, players: reply[offset], maxPlayers: reply[offset + 1] };
}

// Steam A2S_INFO query (CS2, TF2, Left 4 Dead 2 and other Source games).
function querySource(host, port, timeout = 2000) {
	return new Promise((resolve) => {
		const socket = dgram.createSocket('udp4');
		const finish = (result) => {
			clearTimeout(timer);
			socket.close();
			resolve(result);
		};
		const timer = setTimeout(() => finish({ online: false }), timeout);
		const send = (packet) => socket.send(packet, port, host, (err) => err && finish({ online: false }));

		socket.once('error', () => finish({ online: false }));
		socket.on('message', (reply) => {
			if (reply[4] === 0x41) {
				send(Buffer.concat([infoRequest, reply.subarray(5, 9)]));
			} else if (reply[4] === 0x49) {
				finish(parseInfo(reply));
			}
		});
		send(infoRequest);
	});
}

// Anything else: is the TCP port open?
function queryTcp(host, port, timeout = 2000) {
	return new Promise((resolve) => {
		const socket = net.connect({ host, port });
		const finish = (online) => {
			socket.destroy();
			resolve({ online });
		};

		socket.setTimeout(timeout, () => finish(false));
		socket.once('connect', () => finish(true));
		socket.once('error', () => finish(false));
	});
}

const queryServer = ({ type, host, port }) => (type === 'source' ? querySource : queryTcp)(host, port);

module.exports = { queryServer, querySource, parseInfo };
