// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions`, keyed by the same
// `key`. Fields arrive resolved; the returned object holds the declared
// outputs. Scene TRIGGERS are fired by index.js (see fireConnectionEvent).
// Never fire a scene event as a consequence of a received action.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices, switchDevice } from './devices.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_switch(gladys, { fields, hub }) {
    logger.info(`Scene action set_switch <- ${fields.device} ${fields.state}`);
    const applied = await switchDevice(gladys, hub, fields.device, fields.state === 'on');
    return { applied };
  },

  async refresh_devices(gladys, { hub }) {
    const devices = buildDiscoveredDevices(gladys, hub);
    await gladys.publishDiscoveredDevices(devices);
    return { devices: devices.length };
  },
};
