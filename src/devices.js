// -----------------------------------------------------------------------------
// Gladys side of the iNELS devices: the discovery payload, the state
// publication and the commands. The hub (src/inels.js) knows the protocol, this
// module knows Gladys.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { KIND } from './inels.js';

const logger = createLogger({ name: 'devices' });

// Part of the external ids, which are forever: never rename these.
const EXTERNAL_TYPE = { [KIND.SWITCH]: 'switch', [KIND.DIMMER]: 'light' };
export const FEATURE = { ON_OFF: 'on-off', BRIGHTNESS: 'brightness' };

export const DEVICE_CONNECTION_TRIGGER = 'device_connection_changed';

const idsOf = (gladys, entry) => gladys.externalIds(EXTERNAL_TYPE[entry.kind], entry.platformId);

export const deviceExternalId = (gladys, entry) => idsOf(gladys, entry).device;

export function buildDevice(gladys, entry) {
  const ids = idsOf(gladys, entry);
  const dimmer = entry.kind === KIND.DIMMER;
  const features = [
    {
      name: dimmer ? 'Light' : 'Switch',
      external_id: ids.feature(FEATURE.ON_OFF),
      category: dimmer ? DEVICE_FEATURE_CATEGORIES.LIGHT : DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: dimmer ? DEVICE_FEATURE_TYPES.LIGHT.BINARY : DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
  ];
  if (dimmer) {
    features.push({
      name: 'Brightness',
      external_id: ids.feature(FEATURE.BRIGHTNESS),
      category: DEVICE_FEATURE_CATEGORIES.LIGHT,
      type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    });
  }
  return {
    name: `iNELS ${dimmer ? 'dimmer' : 'switch'} ${entry.id}`,
    external_id: ids.device,
    features,
  };
}

export const buildDiscoveredDevices = (gladys, hub) =>
  [...hub.devices.values()].map((entry) => buildDevice(gladys, entry));

/** The hub entry behind a Gladys device external_id, if the hub has seen it. */
export function findEntry(gladys, hub, externalId) {
  return [...hub.devices.values()].find((entry) => deviceExternalId(gladys, entry) === externalId);
}

/** Publish the known state of a device to Gladys. */
export async function publishEntryState(gladys, entry) {
  if (!entry.state) return;
  const ids = idsOf(gladys, entry);
  await gladys.publishState(ids.feature(FEATURE.ON_OFF), entry.state.on ? 1 : 0);
  if (entry.kind === KIND.DIMMER) {
    await gladys.publishState(ids.feature(FEATURE.BRIGHTNESS), entry.state.brightness);
  }
}

/** A user command on one feature (onSetValue). */
export async function setFeatureValue(gladys, hub, device, feature, value) {
  const entry = findEntry(gladys, hub, device.external_id);
  if (!entry) throw new Error(`Unknown iNELS device ${device.external_id}`);
  const ids = idsOf(gladys, entry);
  if (feature.external_id === ids.feature(FEATURE.ON_OFF)) {
    hub.command(entry, { on: value === 1 });
  } else if (feature.external_id === ids.feature(FEATURE.BRIGHTNESS)) {
    hub.command(entry, { brightness: Math.max(0, Math.min(100, value)) });
  } else {
    logger.warn(`Unknown feature: ${feature.external_id}`);
    return;
  }
  await publishEntryState(gladys, entry);
}

/** Switch a device on or off from a scene or a widget. */
export async function switchDevice(gladys, hub, externalId, on) {
  const entry = findEntry(gladys, hub, externalId);
  if (!entry) return false;
  hub.command(entry, { on });
  await publishEntryState(gladys, entry);
  return true;
}

/** Fire the connection scene trigger: the device went offline or came back. */
export async function fireConnectionEvent(gladys, entry) {
  await gladys.publishSceneEvent(DEVICE_CONNECTION_TRIGGER, {
    device: deviceExternalId(gladys, entry),
    device_name: buildDevice(gladys, entry).name,
    connection: entry.online ? 'online' : 'offline',
  });
}
