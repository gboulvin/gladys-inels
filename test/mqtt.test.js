import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {
  MqttClient,
  PACKET,
  PacketParser,
  decodePublish,
  encodeConnect,
  encodePacket,
  encodePublish,
  encodeSubscribe,
} from '../src/mqtt.js';

test('PacketParser reassembles packets split across chunks', () => {
  const bytes = Buffer.concat([encodePublish('a/b', 'hello'), encodePublish('c', 'x')]);
  const parser = new PacketParser();
  assert.equal(parser.push(bytes.subarray(0, 4)).length, 0);
  const packets = parser.push(bytes.subarray(4));
  assert.equal(packets.length, 2);
  const first = decodePublish(packets[0]);
  assert.equal(first.topic, 'a/b');
  assert.equal(first.payload.toString(), 'hello');
});

test('long payloads use a multi-byte remaining length', () => {
  const payload = 'z'.repeat(300);
  const [packet] = new PacketParser().push(encodePublish('t', payload));
  assert.equal(decodePublish(packet).payload.toString(), payload);
});

test('CONNECT carries the credentials only when given', () => {
  assert.equal(encodeConnect({ clientId: 'c' })[9] & 0xc0, 0);
  const withAuth = encodeConnect({ clientId: 'c', username: 'u', password: 'p' });
  assert.equal(withAuth[9] & 0xc0, 0xc0);
  assert.equal(withAuth[0] >> 4, PACKET.CONNECT);
});

test('SUBSCRIBE uses the mandatory 0b0010 flags', () => {
  assert.equal(encodeSubscribe(1, ['inels/status/#'])[0], 0x82);
  assert.equal(encodePacket(PACKET.PINGREQ, 0, Buffer.alloc(0)).length, 2);
});

test('the client talks to a local broker stub: subscribe, message, publish', async () => {
  const received = [];
  const server = net.createServer((socket) => {
    const parser = new PacketParser();
    socket.on('data', (chunk) => {
      for (const packet of parser.push(chunk)) {
        received.push(packet.type);
        if (packet.type === PACKET.CONNECT) {
          socket.write(Buffer.from([0x20, 2, 0, 0]));
        } else if (packet.type === PACKET.SUBSCRIBE) {
          socket.write(encodePublish('inels/status/gw/02/aa', '01'));
        }
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const client = new MqttClient({ host: '127.0.0.1', port: server.address().port, clientId: 't' });
  try {
    client.subscribe(['inels/status/#']);
    const message = new Promise((resolve) => client.on('message', (t, p) => resolve([t, p])));
    client.connect();
    const [topic, payload] = await message;
    assert.equal(topic, 'inels/status/gw/02/aa');
    assert.equal(payload.toString(), '01');
    client.publish('inels/set/gw/02/aa', '00');
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.ok(received.includes(PACKET.PUBLISH));
  } finally {
    client.end();
    server.close();
  }
});
