// -----------------------------------------------------------------------------
// iNELS protocol and device registry.
//
// iNELS central units (eLAN, BUS) publish every device on an MQTT broker:
//   inels/status/<gateway>/<type>/<id>     state, hex-encoded bytes (retained)
//   inels/connected/<gateway>/<type>/<id>  "on" / "off": device reachability
//   inels/set/<gateway>/<type>/<id>        commands, hex-encoded bytes
// The hub subscribes to the status and connected topics: the broker replays
// the retained messages, so the devices discover themselves.
//
// The `type` byte below is the part to validate on real hardware: only the
// types listed in DEVICE_KINDS are exposed, any other one is ignored.
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';
import { MqttClient } from './mqtt.js';

export const KIND = { SWITCH: 'switch', DIMMER: 'dimmer' };

// iNELS device type byte (hex) -> what the integration exposes.
export const DEVICE_KINDS = { '02': KIND.SWITCH, '05': KIND.DIMMER };

const TOPIC = /^inels\/(status|connected)\/([^/]+)\/(?:gw\/)?([0-9a-fA-F]{2})\/([^/]+)$/;

/** Parse an iNELS topic, or null when it is not a supported device one. */
export function parseTopic(topic) {
  const match = TOPIC.exec(topic);
  if (!match) return null;
  const kind = DEVICE_KINDS[match[3].toLowerCase()];
  if (!kind) return null;
  return {
    channel: match[1],
    gateway: match[2],
    typeCode: match[3].toLowerCase(),
    id: match[4],
    kind,
  };
}

/** First byte of a hex payload (spaces and a trailing newline are tolerated). */
export function firstByte(payload) {
  const hex = payload.toString('utf8').replace(/\s+/g, '');
  if (!/^[0-9a-fA-F]{2}/.test(hex)) return null;
  return parseInt(hex.slice(0, 2), 16);
}

/** Decode a status payload into the state of a device kind, or null. */
export function decodeState(kind, payload) {
  const byte = firstByte(payload);
  if (byte === null) return null;
  if (kind === KIND.DIMMER) {
    const brightness = Math.min(byte, 100);
    return { on: brightness > 0, brightness };
  }
  return { on: byte !== 0 };
}

/** Encode a command payload (hex string) for a device kind. */
export function encodeCommand(kind, { on, brightness }) {
  const byte =
    kind === KIND.DIMMER ? Math.max(0, Math.min(100, Math.round(brightness))) : on ? 1 : 0;
  return byte.toString(16).padStart(2, '0');
}

export function decodeConnected(payload) {
  return ['on', '1', 'true'].includes(payload.toString('utf8').trim().toLowerCase());
}

/** The stable per-device id: the gateway and the device id, never a label. */
export const platformIdOf = ({ gateway, id }) => `${gateway}-${id}`;

/**
 * Events: `connection` (boolean), `device` (new entry), `state` (entry),
 * `online` (entry, whose `online` just changed).
 */
export class InelsHub extends EventEmitter {
  devices = new Map(); // platformId -> entry
  connected = false;
  #client = null;
  #createClient;

  constructor({ createClient = (options) => new MqttClient(options) } = {}) {
    super();
    this.#createClient = createClient;
  }

  start(config) {
    this.stop();
    if (!config.mqtt_host) return false;
    const client = this.#createClient({
      host: config.mqtt_host,
      port: config.mqtt_port,
      username: config.mqtt_username,
      password: config.mqtt_password,
      clientId: `gladys-inels-${Math.random().toString(16).slice(2, 10)}`,
    });
    client.on('connect', () => {
      this.connected = true;
      this.emit('connection', true);
    });
    client.on('close', () => {
      this.connected = false;
      this.emit('connection', false);
    });
    // Without a listener an 'error' event would crash the process.
    client.on('error', (err) => this.emit('error', err));
    client.on('message', (topic, payload) => this.#onMessage(topic, payload));
    client.subscribe(['inels/status/#', 'inels/connected/#']);
    client.connect();
    this.#client = client;
    return true;
  }

  stop() {
    this.#client?.end();
    this.#client = null;
    if (this.connected) {
      this.connected = false;
      this.emit('connection', false);
    }
  }

  #entryFor(parsed, topic) {
    const key = platformIdOf(parsed);
    let entry = this.devices.get(key);
    if (!entry) {
      entry = {
        platformId: key,
        gateway: parsed.gateway,
        id: parsed.id,
        kind: parsed.kind,
        statusTopic: null,
        state: null,
        online: true,
      };
      this.devices.set(key, entry);
      this.emit('device', entry);
    }
    if (parsed.channel === 'status') entry.statusTopic = topic;
    return entry;
  }

  #onMessage(topic, payload) {
    const parsed = parseTopic(topic);
    if (!parsed) return;
    const entry = this.#entryFor(parsed, topic);
    if (parsed.channel === 'status') {
      const state = decodeState(entry.kind, payload);
      if (state) {
        entry.state = state;
        if (state.brightness > 0) entry.lastBrightness = state.brightness;
        this.emit('state', entry);
      }
    } else {
      const online = decodeConnected(payload);
      if (online !== entry.online) {
        entry.online = online;
        this.emit('online', entry);
      }
    }
  }

  /** Send a command; the device echoes its new state on its status topic. */
  command(entry, patch) {
    if (!this.#client || !this.connected) throw new Error('Not connected to the MQTT broker');
    if (!entry.statusTopic) throw new Error(`No status received yet for ${entry.platformId}`);
    const next = { ...entry.state, ...patch };
    if (entry.kind === KIND.DIMMER && patch.brightness === undefined) {
      // "Turn on" restores the last brightness; "turn off" is brightness 0.
      next.brightness = patch.on ? entry.lastBrightness || 100 : 0;
    }
    if (next.brightness > 0) entry.lastBrightness = next.brightness;
    const topic = entry.statusTopic.replace('/status/', '/set/');
    this.#client.publish(topic, encodeCommand(entry.kind, next));
    entry.state =
      entry.kind === KIND.DIMMER
        ? { on: next.brightness > 0, brightness: next.brightness }
        : { on: next.on };
    return entry.state;
  }
}
