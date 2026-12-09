# iNELS

Control ELKO EP iNELS lights and switches locally over MQTT.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **iNELS** and click **Install**.
3. Wait for the container to start.

## Configuration

iNELS central units (eLAN, BUS) must run firmware with MQTT support (`mqtt_1.0` or later) and be connected to an MQTT broker. In the **Configuration** tab, enter the broker address, port (1883 by default) and, if needed, the username and password. Everything stays on your local network: no cloud account is needed.

## Usage

The integration subscribes to the broker and finds the devices by itself. Open **Discovery**, scan, and add the switches and dimmable lights found. Commands and states work in both directions. Only the supported device types are listed; others are ignored.

## Scenes and dashboards

- Trigger **Device connection changed**: fires when a device goes offline or comes back online (filter by device or connection).
- Action **Switch an iNELS device**: turns a switch or light on or off.
- Action **Refresh iNELS devices**: publishes the devices found on the broker.
- Widget **iNELS status**: broker link, devices found and offline devices, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-inels/issues). Note: the iNELS device type codes were not yet validated on real hardware.
