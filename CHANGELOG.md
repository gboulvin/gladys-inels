# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- iNELS integration over the local network: a built-in MQTT client connects to the broker of the iNELS central unit (eLAN, BUS) and discovers switches and dimmable lights, with two-way state and commands. The device type codes await validation on real hardware.
- Scene trigger "Device connection changed", scene actions "Switch an iNELS device" and "Refresh iNELS devices", and the "iNELS status" dashboard widget.
- Documentation and manifest texts in English, French, German and Spanish; a new cover image.

### Changed

- Template demo code (weather station, demo devices, Open-Meteo) removed; transport is now `local` only.

[Unreleased]: https://github.com/gboulvin/gladys-inels/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-inels/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-inels/releases/tag/v1.1.0
