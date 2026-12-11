# Carte touristique et signalements au Maroc

Projet d'apprentissage : créer une carte interactive pour aider les voyageurs à découvrir des lieux de promenade et à consulter des signalements de vigilance au Maroc.

## État du projet

Priorité actuelle : Lot 2 — revue de l’explorateur et accessibilité. La sélection des lieux est synchronisée; repères activables au clavier; le parcours, les états, l’aide, les urgences et le formulaire sont disponibles en français, anglais, espagnol et arabe (RTL), avec traductions chargées à la demande. Les vues mobile (390 px, français et arabe RTL) et desktop (1440 px) ont été revues, sans débordement horizontal; les libellés de catégories sont uniformes et les états de chargement/résultats sont annoncés. Il reste à valider avec un lecteur d’écran réel. Voir [docs/SPRINTS.md](docs/SPRINTS.md) et le [brief pour Claude](docs/CLAUDE-HANDOFF.md).

## Pile technique visée

- Frontend : Angular et TypeScript
- Carte et lieux : Leaflet, tuiles OpenStreetMap et résultats à proximité via Overpass Afrique (extrait régional actualisé quotidiennement), avec attribution visible
- Backend : Java et Spring Boot
- Base de données : PostgreSQL avec PostGIS
- Environnement de développement : Docker

Les outils seront introduits progressivement au fil des sprints.

## Principes de données

- Les données cartographiques et les signalements de sécurité sont deux sources différentes.
- Un signalement devra préciser sa catégorie, sa date et sa provenance.
- Les informations de démonstration seront explicitement fictives.
- Les couleurs vert et rouge ne devront pas être présentées comme une garantie de sécurité ou de danger.
- Les licences et les exigences d'attribution seront vérifiées pour chaque source utilisée.

## Démarrage

Dans Kali sous WSL, depuis la racine du dépôt :

```bash
cd /mnt/c/Users/marwa/Desktop/maps/frontend/app
npm start
```

Ouvre ensuite `http://localhost:4200`. La page HTML/CSS/JavaScript d'exercice reste disponible dans [frontend/basics/index.html](frontend/basics/index.html). Voir [docs/SPRINTS.md](docs/SPRINTS.md) pour le parcours et le tableau de suivi.

## Donnees de tout le Maroc

Un import national OpenStreetMap a charge 8 150 lieux nommes dans PostgreSQL/PostGIS. Pour refaire l'import ou comprendre les licences, la recherche de proximite et la recherche de localites partout au Maroc, consulte [docs/OSM-DATA.md](docs/OSM-DATA.md) et [backend/scripts/osm](backend/scripts/osm).

Les signalements sont enregistres en attente de moderation ; seuls les signalements valides et recents peuvent apparaitre en rouge. Voir les routes et la configuration de moderation dans [docs/OSM-DATA.md](docs/OSM-DATA.md).

Pour les autres depots GitHub qui peuvent enrichir la carte, leurs apports, licences et limites, consulte [docs/GITHUB-DATA-SOURCES.md](docs/GITHUB-DATA-SOURCES.md).

