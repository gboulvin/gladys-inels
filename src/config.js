// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the object,
// so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  mqtt_host: '',
  mqtt_port: 1883,
  mqtt_username: '',
  mqtt_password: '',
};

export function normalizeConfig(raw = {}) {
  const port = Number(raw.mqtt_port ?? DEFAULT_CONFIG.mqtt_port);
  return {
    mqtt_host: String(raw.mqtt_host ?? '').trim(),
    // Config may arrive as strings from a form.
    mqtt_port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.mqtt_port,
    mqtt_username: String(raw.mqtt_username ?? '').trim(),
    mqtt_password: String(raw.mqtt_password ?? ''),
  };
}
