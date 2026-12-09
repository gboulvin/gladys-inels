# iNELS

Pilotez en local vos lampes et prises ELKO EP iNELS via MQTT.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **iNELS** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Les centrales iNELS (eLAN, BUS) doivent avoir un firmware compatible MQTT (`mqtt_1.0` ou plus) et être reliées à un broker MQTT. Dans l'onglet **Configuration**, saisissez l'adresse du broker, le port (1883 par défaut) et, si besoin, l'utilisateur et le mot de passe. Tout reste sur votre réseau local : aucun compte cloud n'est nécessaire.

## Utilisation

L'intégration s'abonne au broker et trouve seule les appareils. Ouvrez **Découverte**, lancez une recherche, puis ajoutez les prises et lampes variables trouvées. Commandes et états fonctionnent dans les deux sens. Seuls les types d'appareils pris en charge sont listés ; les autres sont ignorés.

## Scènes et tableaux de bord

- Déclencheur **Connexion d'un appareil modifiée** : se déclenche quand un appareil passe hors ligne ou revient en ligne (filtre par appareil ou connexion).
- Action **Commuter un appareil iNELS** : allume ou éteint une prise ou une lampe.
- Action **Actualiser les appareils iNELS** : publie les appareils trouvés sur le broker.
- Widget **État iNELS** : lien avec le broker, appareils trouvés et hors ligne, avec un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-inels/issues). À noter : les codes de type d'appareil iNELS n'ont pas encore été validés sur du matériel réel.
