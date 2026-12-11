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

### Démarrer l’application complète avec Docker

Il faut Docker Desktop avec l’intégration WSL activée. Depuis la racine du dépôt, copie `.env.example` vers `.env`, puis lance :

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build -d
```

Ouvre ensuite [http://localhost:4200/explorer?ville=Fes](http://localhost:4200/explorer?ville=Fes). L’interface, l’API Spring Boot et PostgreSQL/PostGIS démarrent ensemble. L’API de santé est disponible sur [http://localhost:8080/api/health](http://localhost:8080/api/health).

Pour charger aussi l’extrait national OSM dans PostGIS (téléchargement et import initial) :

```powershell
docker compose --profile import build osm-importer
docker compose --profile import run --rm osm-importer
```

Le guide complet, les commandes d’arrêt et les limites de l’import sont dans [docs/DOCKER.md](docs/DOCKER.md).

### Développement Angular seul

Pour travailler uniquement sur l’interface dans Kali sous WSL :

```bash
cd /mnt/c/Users/marwa/Desktop/maps/frontend/app
npm start
```

Le proxy Angular relaie les appels `/api` vers l’API locale sur le port 8080.

Ouvre ensuite `http://localhost:4200`. La page HTML/CSS/JavaScript d'exercice reste disponible dans [frontend/basics/index.html](frontend/basics/index.html). Voir [docs/SPRINTS.md](docs/SPRINTS.md) pour le parcours et le tableau de suivi.

## Donnees de tout le Maroc

L’import national OpenStreetMap dans PostGIS est disponible, mais doit encore être exécuté et vérifié dans ton environnement Docker. Le fichier PBF est conservé dans un volume Docker. Pour les étapes, licences, recherche de proximité et recherche de localités partout au Maroc, consulte [docs/OSM-DATA.md](docs/OSM-DATA.md) et [backend/scripts/osm](backend/scripts/osm).

Les signalements sont enregistres en attente de moderation ; seuls les signalements valides et recents peuvent apparaitre en rouge. Voir les routes et la configuration de moderation dans [docs/OSM-DATA.md](docs/OSM-DATA.md).

Pour les autres depots GitHub qui peuvent enrichir la carte, leurs apports, licences et limites, consulte [docs/GITHUB-DATA-SOURCES.md](docs/GITHUB-DATA-SOURCES.md).

