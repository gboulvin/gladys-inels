import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { InelsHub } from '../src/inels.js';
import { INELS_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const widget = WIDGETS[INELS_STATUS_WIDGET];

function connectedHub() {
  const client = new EventEmitter();
  Object.assign(client, { subscribe() {}, connect: () => client.emit('connect'), end() {} });
  const hub = new InelsHub({ createClient: () => client });
  const config = normalizeConfig({ mqtt_host: 'b' });
  hub.start(config);
  client.emit('message', 'inels/status/gw1/02/aa', Buffer.from('01'));
  client.emit('message', 'inels/connected/gw1/02/aa', Buffer.from('off'));
  return { hub, config };
}

test('the status content is valid in every connection state', async () => {
  const gladys = createFakeGladys();
  const { hub, config } = connectedHub();
  const content = await widget.get(gladys, { config, hub });
  assert.deepEqual(validateWidgetContent(content), []);
  const [status] = content.components;
  assert.equal(status.items.at(-1).value, '1', 'one offline device');

  hub.stop();
  assert.deepEqual(validateWidgetContent(await widget.get(gladys, { config, hub })), []);
  const empty = new InelsHub();
  const content2 = await widget.get(gladys, { config: normalizeConfig(), hub: empty });
  assert.deepEqual(validateWidgetContent(content2), []);
});

test('the refresh button publishes the devices and answers a short toast', async () => {
  const gladys = createFakeGladys();
  const { hub, config } = connectedHub();
  const content = await widget.get(gladys, { config, hub });
  const button = content.components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, { actionKey: button.action.key, hub, config });
  assert.ok(message.en.length <= 200);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('an unknown widget action fails', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'x', hub: new InelsHub() }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
