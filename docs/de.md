# iNELS

ELKO EP iNELS Lampen und Schalter lokal über MQTT steuern.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **iNELS** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Die iNELS-Zentralen (eLAN, BUS) benötigen eine Firmware mit MQTT-Unterstützung (`mqtt_1.0` oder neuer) und müssen mit einem MQTT-Broker verbunden sein. Geben Sie im Tab **Konfiguration** die Broker-Adresse, den Port (standardmäßig 1883) und bei Bedarf Benutzer und Passwort ein. Alles bleibt in Ihrem lokalen Netzwerk: kein Cloud-Konto nötig.

## Verwendung

Die Integration abonniert den Broker und findet die Geräte selbst. Öffnen Sie **Erkennung**, starten Sie die Suche und fügen Sie die gefundenen Schalter und dimmbaren Lampen hinzu. Befehle und Zustände funktionieren in beide Richtungen. Nur unterstützte Gerätetypen werden aufgelistet, andere werden ignoriert.

## Szenen und Dashboards

- Auslöser **Geräteverbindung geändert**: wird ausgelöst, wenn ein Gerät offline geht oder wieder online ist (Filter nach Gerät oder Verbindung).
- Aktion **iNELS-Gerät schalten**: schaltet einen Schalter oder eine Lampe ein oder aus.
- Aktion **iNELS-Geräte aktualisieren**: veröffentlicht die am Broker gefundenen Geräte.
- Widget **iNELS-Status**: Brokerverbindung, gefundene und Offline-Geräte, mit Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-inels/issues). Hinweis: Die iNELS-Gerätetypcodes wurden noch nicht an echter Hardware geprüft.
