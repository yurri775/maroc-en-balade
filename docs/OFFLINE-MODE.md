# Mode hors connexion

## Fonctionnement retenu

La carte n’utilise plus le serveur de tuiles raster OSM. Elle s’appuie sur MapLibre GL JS et une archive PMTiles locale, dérivée des données OpenStreetMap. Après préparation de cette archive et démarrage local des services, la carte, les lieux de PostGIS, la recherche de communes, le GPS et les signalements enregistrés sur la base locale ne nécessitent pas Internet.

Le service worker conserve l’application, les 1 503 communes, les réponses de lieux déjà consultées, les polices/icônes cartographiques et les plages de l’archive cartographique déjà affichées. Les résultats Overpass consultés sont aussi stockés durablement sur l’appareil; ils sont utilisés comme repli et peuvent être anciens. Les nouvelles requêtes Overpass et les recherches de photos exactes Wikimedia restent des enrichissements réseau.

Les signalements ne sont pas mis en cache dans le navigateur: lorsqu’Internet ou l’API locale est indisponible, l’interface ne prétend pas afficher des alertes récentes. Une panne du processus Docker local empêche aussi l’accès aux données de PostGIS tant que le service n’est pas redémarré.

## Préparation initiale

Dans Kali/WSL, avec Docker, Git, curl et Node/npm disponibles :

```bash
cd /mnt/c/Users/marwa/Desktop/maps/frontend/app
npm install
npm run prepare:offline-map
```

La préparation extrait la zone du Maroc à partir du canal PMTiles de Protomaps, jusqu’au zoom 14, puis récupère localement polices et sprites. Prévois de l’espace disque : la taille dépend de la densité des données et du zoom. Le fichier `frontend/app/public/maps/morocco.pmtiles` et le dossier `map-assets` sont exclus de Git. Pour Docker, reconstruis ensuite le frontend depuis la racine du dépôt :

```bash
docker compose up --build -d frontend
```

Le PMTiles est servi par le conteneur local. Le navigateur peut alors continuer à lire l’archive et l’API locale après une coupure Internet, tant que l’appareil et les conteneurs restent allumés. La première préparation de l’archive nécessite une connexion.

## Données cartographiques et attribution

Le serveur standard `tile.openstreetmap.org` n’est pas utilisé pour les cartes hors ligne. Sa politique interdit le préchargement et l’usage hors ligne; l’archive locale respecte le mode prévu par cette politique pour les cartes hors ligne. Afficher l’attribution OpenStreetMap et Protomaps dans le contrôle de carte. L’archive doit être actualisée manuellement en relançant la préparation, quand Internet est disponible.

Le paquet PMTiles contient le fond vectoriel et les repères cartographiques standards, pas une garantie de sécurité ni tous les lieux touristiques. Les lieux locaux proviennent de PostGIS et des caches de consultation; toute donnée hors ligne peut être datée. Les photos Wikimedia sont optionnelles et absentes si elles n’ont pas déjà été chargées et conservées par le navigateur.
