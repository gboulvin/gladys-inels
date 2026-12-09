// -----------------------------------------------------------------------------
// Minimal MQTT 3.1.1 client (QoS 0), on node:net only.
//
// Why not a library: the SDK is the integration's only runtime dependency, and
// the iNELS central unit needs nothing beyond CONNECT, SUBSCRIBE, PUBLISH and
// PINGREQ. The packet codec is kept pure (functions on Buffers) so the tests
// run it without any network.
// -----------------------------------------------------------------------------

import net from 'node:net';
import { EventEmitter } from 'node:events';

export const PACKET = {
  CONNECT: 1,
  CONNACK: 2,
  PUBLISH: 3,
  SUBSCRIBE: 8,
  PINGREQ: 12,
  PINGRESP: 13,
  DISCONNECT: 14,
};

function encodeRemainingLength(length) {
  const bytes = [];
  let rest = length;
  do {
    let digit = rest % 128;
    rest = Math.floor(rest / 128);
    if (rest > 0) digit |= 0x80;
    bytes.push(digit);
  } while (rest > 0);
  return Buffer.from(bytes);
}

function encodeString(text) {
  const data = Buffer.from(text, 'utf8');
  return Buffer.concat([Buffer.from([data.length >> 8, data.length & 0xff]), data]);
}

export function encodePacket(type, flags, body) {
  return Buffer.concat([
    Buffer.from([(type << 4) | flags]),
    encodeRemainingLength(body.length),
    body,
  ]);
}

export function encodeConnect({ clientId, username, password, keepAlive = 30 }) {
  let connectFlags = 0x02; // clean session
  const parts = [encodeString(clientId)];
  if (username) {
    connectFlags |= 0x80;
    parts.push(encodeString(username));
    if (password) {
      connectFlags |= 0x40;
      parts.push(encodeString(password));
    }
  }
  const header = Buffer.concat([
    encodeString('MQTT'),
    Buffer.from([4, connectFlags, keepAlive >> 8, keepAlive & 0xff]),
  ]);
  return encodePacket(PACKET.CONNECT, 0, Buffer.concat([header, ...parts]));
}

export function encodeSubscribe(packetId, topics) {
  const body = [Buffer.from([packetId >> 8, packetId & 0xff])];
  for (const topic of topics) {
    body.push(encodeString(topic), Buffer.from([0]));
  }
  return encodePacket(PACKET.SUBSCRIBE, 2, Buffer.concat(body));
}

export function encodePublish(topic, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
  return encodePacket(PACKET.PUBLISH, 0, Buffer.concat([encodeString(topic), data]));
}

/** Decode the body of a PUBLISH packet (QoS 0 or 1: the packet id is skipped). */
export function decodePublish({ flags, body }) {
  const topicLength = body.readUInt16BE(0);
  const topic = body.toString('utf8', 2, 2 + topicLength);
  const qos = (flags >> 1) & 0x03;
  const start = 2 + topicLength + (qos > 0 ? 2 : 0);
  return { topic, payload: body.subarray(start) };
}

/** Reassemble packets from a TCP byte stream. */
export class PacketParser {
  #buffer = Buffer.alloc(0);

  push(chunk) {
    this.#buffer = Buffer.concat([this.#buffer, chunk]);
    const packets = [];
    for (;;) {
      const buf = this.#buffer;
      let length = 0;
      let multiplier = 1;
      let offset = 1;
      let complete = false;
      while (offset < buf.length && offset <= 4) {
        const digit = buf[offset];
        offset += 1;
        length += (digit & 0x7f) * multiplier;
        multiplier *= 128;
        if ((digit & 0x80) === 0) {
          complete = true;
          break;
        }
      }
      if (!complete || buf.length < offset + length) break;
      packets.push({
        type: buf[0] >> 4,
        flags: buf[0] & 0x0f,
        body: buf.subarray(offset, offset + length),
      });
      this.#buffer = buf.subarray(offset + length);
    }
    return packets;
  }
}

/**
 * Events: `connect`, `message` (topic, payload Buffer), `close`, `error`.
 * Reconnects by itself, with a growing delay, until `end()` is called.
 */
export class MqttClient extends EventEmitter {
  #options;
  #socket = null;
  #timers = {};
  #stopped = false;
  #retryDelay = 1000;
  #topics = [];

  constructor(options) {
    super();
    this.#options = options;
  }

  get connected() {
    return this.#socket?.connacked === true;
  }

  connect() {
    this.#stopped = false;
    const { host, port } = this.#options;
    const socket = net.connect({ host, port });
    socket.connacked = false;
    this.#socket = socket;
    const parser = new PacketParser();
    socket.setNoDelay(true);
    socket.on('connect', () => socket.write(encodeConnect(this.#options)));
    socket.on('data', (chunk) => {
      try {
        for (const packet of parser.push(chunk)) this.#onPacket(socket, packet);
      } catch (err) {
        socket.destroy(err);
      }
    });
    socket.on('error', (err) => this.emit('error', err));
    socket.on('close', () => {
      const wasConnected = socket.connacked;
      socket.connacked = false;
      clearInterval(this.#timers.ping);
      if (this.#socket === socket) this.#socket = null;
      if (wasConnected) this.emit('close');
      if (!this.#stopped) {
        this.#timers.retry = setTimeout(() => this.connect(), this.#retryDelay);
        this.#retryDelay = Math.min(this.#retryDelay * 2, 30_000);
      }
    });
  }

  #onPacket(socket, { type, flags, body }) {
    if (type === PACKET.CONNACK) {
      if (body[1] !== 0) {
        socket.destroy(new Error(`MQTT connection refused (code ${body[1]})`));
        return;
      }
      socket.connacked = true;
      this.#retryDelay = 1000;
      const keepAlive = this.#options.keepAlive ?? 30;
      this.#timers.ping = setInterval(
        () => socket.write(encodePacket(PACKET.PINGREQ, 0, Buffer.alloc(0))),
        (keepAlive * 1000) / 2,
      );
      this.#timers.ping.unref?.();
      if (this.#topics.length > 0) socket.write(encodeSubscribe(1, this.#topics));
      this.emit('connect');
    } else if (type === PACKET.PUBLISH) {
      const { topic, payload } = decodePublish({ flags, body });
      this.emit('message', topic, payload);
    }
  }

  /** Remembered and re-sent after every reconnection. */
  subscribe(topics) {
    this.#topics = [...new Set([...this.#topics, ...topics])];
    if (this.connected) this.#socket.write(encodeSubscribe(1, topics));
  }

  publish(topic, payload) {
    if (!this.connected) throw new Error('Not connected to the MQTT broker');
    this.#socket.write(encodePublish(topic, payload));
  }

  end() {
    this.#stopped = true;
    clearTimeout(this.#timers.retry);
    clearInterval(this.#timers.ping);
    const socket = this.#socket;
    if (socket) {
      if (socket.connacked) socket.write(encodePacket(PACKET.DISCONNECT, 0, Buffer.alloc(0)));
      socket.end();
      socket.destroy();
    }
  }
}
