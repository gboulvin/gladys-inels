// -----------------------------------------------------------------------------
// Dashboard widget: the state of the link with the iNELS broker and of the
// devices. Declarative content, rendered by Gladys (see the SDK README).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from './devices.js';

const logger = createLogger({ name: 'widgets' });

export const INELS_STATUS_WIDGET = 'inels_status';
const ACTIONS = { REFRESH: 'refresh_devices' };

export const WIDGETS = {
  [INELS_STATUS_WIDGET]: {
    async get(gladys, { config, hub }) {
      logger.debug(`onWidgetGet <- ${INELS_STATUS_WIDGET}`);
      const entries = [...hub.devices.values()];
      const offline = entries.filter((entry) => !entry.online).length;
      return {
        ttl_seconds: 300,
        components: [
          {
            type: 'status',
            items: [
              {
                label: {
                  en: 'MQTT broker',
                  fr: 'Broker MQTT',
                  de: 'MQTT-Broker',
                  es: 'Broker MQTT',
                },
                icon: 'wifi',
                value: hub.connected
                  ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
                  : config.mqtt_host
                    ? {
                        en: 'Disconnected',
                        fr: 'Déconnecté',
                        de: 'Getrennt',
                        es: 'Desconectado',
                      }
                    : {
                        en: 'Not configured',
                        fr: 'Non configuré',
                        de: 'Nicht konfiguriert',
                        es: 'Sin configurar',
                      },
                color: hub.connected
                  ? WIDGET_COLORS.SUCCESS
                  : config.mqtt_host
                    ? WIDGET_COLORS.DANGER
                    : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: {
                  en: 'Devices found',
                  fr: 'Appareils trouvés',
                  de: 'Gefundene Geräte',
                  es: 'Dispositivos encontrados',
                },
                icon: 'cpu',
                value: String(entries.length),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: {
                  en: 'Offline devices',
                  fr: 'Appareils hors ligne',
                  de: 'Offline-Geräte',
                  es: 'Dispositivos sin conexión',
                },
                icon: 'alert-triangle',
                value: String(offline),
                color: offline > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
              },
            ],
          },
          {
            type: 'button',
            label: {
              en: 'Refresh devices',
              fr: 'Actualiser les appareils',
              de: 'Geräte aktualisieren',
              es: 'Actualizar dispositivos',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, hub }) {
      logger.info(`onWidgetAction <- ${INELS_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const devices = buildDiscoveredDevices(gladys, hub);
        await gladys.publishDiscoveredDevices(devices);
        return {
          en: `${devices.length} device(s) found.`,
          fr: `${devices.length} appareil(s) trouvé(s).`,
          de: `${devices.length} Gerät(e) gefunden.`,
          es: `${devices.length} dispositivo(s) encontrado(s).`,
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
