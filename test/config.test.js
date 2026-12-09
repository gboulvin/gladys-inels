import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces and trims the values coming from a form', () => {
  const config = normalizeConfig({
    mqtt_host: ' 10.0.0.2 ',
    mqtt_port: '1884',
    mqtt_username: 'u',
  });
  assert.equal(config.mqtt_host, '10.0.0.2');
  assert.equal(config.mqtt_port, 1884);
  assert.equal(config.mqtt_username, 'u');
});

test('normalizeConfig falls back to the default port when it is invalid', () => {
  assert.equal(normalizeConfig({ mqtt_port: 'abc' }).mqtt_port, 1883);
  assert.equal(normalizeConfig({ mqtt_port: 70000 }).mqtt_port, 1883);
});
