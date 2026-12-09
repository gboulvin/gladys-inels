// -----------------------------------------------------------------------------
// Entry point of the iNELS integration: wires the SDK to the iNELS hub
// (MQTT link to the central unit, src/inels.js) and to the Gladys devices.
// Handlers are registered BEFORE connect(). The SDK reads the environment
// variables of the supervisor by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { InelsHub } from './src/inels.js';
import {
  buildDiscoveredDevices,
  fireConnectionEvent,
  publishEntryState,
  setFeatureValue,
} from './src/devices.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const hub = new InelsHub();
let config = normalizeConfig();

const MISSING_HOST = {
  en: 'Set the MQTT broker address in the configuration.',
  fr: "Renseignez l'adresse du broker MQTT dans la configuration.",
  de: 'Geben Sie die Adresse des MQTT-Brokers in der Konfiguration an.',
  es: 'Indique la dirección del broker MQTT en la configuración.',
};
const BROKER_DOWN = {
  en: 'The MQTT broker is unreachable.',
  fr: 'Le broker MQTT est injoignable.',
  de: 'Der MQTT-Broker ist nicht erreichbar.',
  es: 'El broker MQTT no es accesible.',
};

// (Re)connect to the broker with the current configuration.
async function startHub() {
  if (!hub.start(config)) {
    await gladys.setConnectionStatus(false, MISSING_HOST);
  }
}

// --- Hub events -> Gladys ----------------------------------------------------
hub.on('connection', (connected) => {
  gladys.setConnectionStatus(connected, connected ? undefined : BROKER_DOWN).catch(() => {});
  refreshWidgets(gladys);
});
hub.on('error', (err) => logger.warn(`MQTT: ${err.message}`));
hub.on('state', (entry) => {
  publishEntryState(gladys, entry).catch((err) =>
    logger.warn(`publishState failed: ${err.message}`),
  );
});
hub.on('online', (entry) => {
  logger.info(`Device ${entry.platformId} is ${entry.online ? 'online' : 'offline'}`);
  fireConnectionEvent(gladys, entry).catch((err) =>
    logger.warn(`Scene event failed: ${err.message}`),
  );
  refreshWidgets(gladys);
});
hub.on('device', () => refreshWidgets(gladys));

// --- Discovery: the devices the broker told us about -------------------------
gladys.onScanRequest(async () => {
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, hub));
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing makes the SDK acknowledge a failure to Gladys.
  await setFeatureValue(gladys, hub, device, feature, value);
});

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, hub }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, hub }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config, hub }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await startHub();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await startHub();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe die Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  hub.stop();
});

logger.info('Starting the iNELS integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
