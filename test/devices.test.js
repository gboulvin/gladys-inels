import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  InelsHub,
  decodeConnected,
  decodeState,
  encodeCommand,
  parseTopic,
  KIND,
} from '../src/inels.js';
import {
  buildDiscoveredDevices,
  buildDevice,
  fireConnectionEvent,
  publishEntryState,
  setFeatureValue,
  switchDevice,
} from '../src/devices.js';
import { normalizeConfig } from '../src/config.js';

// A fake MQTT client: the tests never touch the network.
class FakeClient extends EventEmitter {
  published = [];
  subscribed = [];
  connected = true;
  subscribe(topics) {
    this.subscribed.push(...topics);
  }
  connect() {
    this.emit('connect');
  }
  publish(topic, payload) {
    this.published.push([topic, payload]);
  }
  end() {}
}

function startHub() {
  const client = new FakeClient();
  const hub = new InelsHub({ createClient: () => client });
  hub.start(normalizeConfig({ mqtt_host: 'broker' }));
  return { hub, client };
}

const feed = (client, topic, payload) => client.emit('message', topic, Buffer.from(payload));

test('parseTopic accepts supported device topics only', () => {
  assert.equal(parseTopic('inels/status/10e97f/02/0a2f0b').kind, KIND.SWITCH);
  assert.equal(parseTopic('inels/status/10e97f/gw/05/0a2f0b').kind, KIND.DIMMER);
  assert.equal(parseTopic('inels/status/10e97f/99/0a2f0b'), null);
  assert.equal(parseTopic('other/status/x/02/y'), null);
});

test('payload codecs', () => {
  assert.deepEqual(decodeState(KIND.SWITCH, Buffer.from('01\n')), { on: true });
  assert.deepEqual(decodeState(KIND.SWITCH, Buffer.from('00')), { on: false });
  assert.deepEqual(decodeState(KIND.DIMMER, Buffer.from('32')), { on: true, brightness: 50 });
  assert.equal(decodeState(KIND.SWITCH, Buffer.from('zz')), null);
  assert.equal(encodeCommand(KIND.SWITCH, { on: true }), '01');
  assert.equal(encodeCommand(KIND.DIMMER, { brightness: 150 }), '64');
  assert.equal(decodeConnected(Buffer.from('on\n')), true);
  assert.equal(decodeConnected(Buffer.from('off')), false);
});

test('the hub discovers devices from the retained messages and Gladys accepts them', async () => {
  const { hub, client } = startHub();
  assert.deepEqual(client.subscribed, ['inels/status/#', 'inels/connected/#']);
  feed(client, 'inels/status/gw1/02/aa', '01');
  feed(client, 'inels/status/gw1/05/bb', '28');
  feed(client, 'inels/status/gw1/77/cc', '01');
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, hub);
  assert.equal(devices.length, 2);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const { hub, client } = startHub();
  feed(client, 'inels/status/gw1/05/bb', '28');
  for (const device of buildDiscoveredDevices(createFakeGladys(), hub)) {
    for (const f of device.features) {
      assert.ok(f.name && Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
});

test('a status message publishes the state to Gladys', async () => {
  const { hub, client } = startHub();
  const gladys = createFakeGladys();
  feed(client, 'inels/status/gw1/05/bb', '28');
  const [entry] = hub.devices.values();
  await publishEntryState(gladys, entry);
  assert.deepEqual(
    gladys.fake.states.map((s) => s.state),
    [1, 40],
  );
});

test('onSetValue sends the command on the set topic and publishes the new state', async () => {
  const { hub, client } = startHub();
  const gladys = createFakeGladys();
  feed(client, 'inels/status/gw1/05/bb', '28');
  const device = buildDiscoveredDevices(gladys, hub)[0];
  const brightness = device.features.find((f) => f.external_id.endsWith('brightness'));
  await setFeatureValue(gladys, hub, device, brightness, 75);
  assert.deepEqual(client.published.at(-1), ['inels/set/gw1/05/bb', '4b']);
  const onOff = device.features[0];
  await setFeatureValue(gladys, hub, device, onOff, 0);
  assert.deepEqual(client.published.at(-1), ['inels/set/gw1/05/bb', '00']);
  await setFeatureValue(gladys, hub, device, onOff, 1);
  assert.deepEqual(client.published.at(-1), ['inels/set/gw1/05/bb', '4b'], 'restores the level');
});

test('an unknown device or a missing broker makes the command fail', async () => {
  const { hub, client } = startHub();
  const gladys = createFakeGladys();
  await assert.rejects(setFeatureValue(gladys, hub, { external_id: 'nope' }, {}, 1), /Unknown/);
  feed(client, 'inels/status/gw1/02/aa', '00');
  hub.connected = false;
  assert.equal(await switchDevice(gladys, hub, 'nope', true), false);
  const [entry] = hub.devices.values();
  assert.throws(() => hub.command(entry, { on: true }), /Not connected/);
});

test('the hub reports connection changes and ignores a start without broker address', () => {
  const hub = new InelsHub({ createClient: () => new FakeClient() });
  assert.equal(hub.start(normalizeConfig()), false);
  const states = [];
  hub.on('connection', (c) => states.push(c));
  hub.start(normalizeConfig({ mqtt_host: 'b' }));
  hub.stop();
  assert.deepEqual(states, [true, false]);
});

test('an offline device fires the connection trigger once per change', async () => {
  const { hub, client } = startHub();
  const gladys = createFakeGladys();
  const changes = [];
  hub.on('online', (entry) => changes.push(entry));
  feed(client, 'inels/status/gw1/02/aa', '01');
  feed(client, 'inels/connected/gw1/02/aa', 'off');
  feed(client, 'inels/connected/gw1/02/aa', 'off');
  assert.equal(changes.length, 1);
  await fireConnectionEvent(gladys, changes[0]);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, 'device_connection_changed');
  assert.equal(event.data.connection, 'offline');
  assert.equal(event.data.device, buildDevice(gladys, changes[0]).external_id);
});
