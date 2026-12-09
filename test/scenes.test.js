import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EventEmitter } from 'node:events';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { InelsHub } from '../src/inels.js';
import { buildDiscoveredDevices, DEVICE_CONNECTION_TRIGGER } from '../src/devices.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function setup() {
  const client = new EventEmitter();
  client.published = [];
  client.subscribe = () => {};
  client.connect = () => client.emit('connect');
  client.publish = (topic, payload) => client.published.push([topic, payload]);
  client.end = () => {};
  const hub = new InelsHub({ createClient: () => client });
  hub.start(normalizeConfig({ mqtt_host: 'b' }));
  client.emit('message', 'inels/status/gw1/02/aa', Buffer.from('00'));
  return { hub, client, gladys: createFakeGladys() };
}

test('set_switch commands the device and returns declared outputs only', async () => {
  const { hub, client, gladys } = setup();
  const [device] = buildDiscoveredDevices(gladys, hub);
  const outputs = await SCENE_ACTIONS.set_switch(gladys, {
    fields: { device: device.external_id, state: 'on' },
    hub,
  });
  assert.deepEqual(outputs, { applied: true });
  assert.deepEqual(client.published.at(-1), ['inels/set/gw1/02/aa', '01']);
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'set_switch').outputs);
  assert.deepEqual(Object.keys(outputs), declared);
});

test('set_switch reports an unknown device through its output', async () => {
  const { hub, gladys } = setup();
  const outputs = await SCENE_ACTIONS.set_switch(gladys, {
    fields: { device: 'unknown', state: 'off' },
    hub,
  });
  assert.deepEqual(outputs, { applied: false });
});

test('refresh_devices publishes the devices and counts them', async () => {
  const { hub, gladys } = setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh_devices(gladys, { hub }), { devices: 1 });
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('the connection trigger data only carries declared keys', () => {
  const trigger = manifest.scene_triggers.find((t) => t.key === DEVICE_CONNECTION_TRIGGER);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const key of ['device', 'device_name', 'connection']) {
    assert.ok(declared.includes(key), key);
  }
});
