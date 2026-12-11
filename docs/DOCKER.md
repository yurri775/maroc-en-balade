# Lancer Maroc en balade avec Docker

Docker Compose lance l’interface Angular/Nginx, l’API Spring Boot et PostgreSQL avec PostGIS. La base utilise un volume nommé pour conserver ses données quand les conteneurs sont arrêtés ou recréés.

## Prérequis

- Docker Desktop installé et démarré.
- Sur Windows avec Kali sous WSL : activer l’intégration de la distribution Kali dans Docker Desktop.

Depuis la racine du dépôt, créer le fichier local de configuration :

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Pour un usage local, le mot de passe de démonstration du fichier d’exemple est accepté. Remplace `DB_PASSWORD` et `MODERATION_API_KEY` avant toute exposition hors de la machine.

## Démarrer

```powershell
docker compose up --build -d
```

La première compilation télécharge les images de base et compile les deux applications; elle peut prendre quelques minutes.

- Application : <http://localhost:4200/explorer?ville=Fes>
- Santé de l’API : <http://localhost:8080/api/health>

Les appels du navigateur à `/api/...` passent par Nginx vers Spring Boot. Le navigateur n’a donc pas besoin de connaître les noms DNS internes des conteneurs.

## Importer les lieux OSM du Maroc dans PostGIS

L’import national est séparé du démarrage normal, car il télécharge un extrait Geofabrik puis le convertit. Lancer une seule fois sur une base vide :

```powershell
docker compose --profile import run --rm osm-importer
```

Le fichier `.osm.pbf` est conservé dans le volume `morocco-osm-data`; PostgreSQL utilise le volume `postgres-data`. Reconstruis l’image de l’importeur après toute modification de ses scripts, puis lance-le :

```powershell
docker compose --profile import build osm-importer
docker compose --profile import run --rm osm-importer
```

L’import télécharge ou réutilise l’extrait complet, recrée sa table de travail, puis synchronise les lieux OSM (ajouts, mises à jour et suppressions) dans une transaction. Il ne faut pas interrompre le conteneur pendant cette synchronisation.

## Suivre et arrêter

```powershell
docker compose ps
docker compose logs -f frontend backend db
docker compose down
```

`docker compose down` conserve les volumes. Pour supprimer aussi la base et le PBF téléchargé, la commande `docker compose down -v` efface définitivement ces données locales.

## Mode développement

Le frontend peut aussi tourner avec `npm start` dans `frontend/app`; `proxy.conf.json` relaie les requêtes `/api` vers `http://localhost:8080`. L’API et PostgreSQL peuvent rester dans Docker Compose pendant que le code Angular se recharge à chaud.

## État de vérification

La configuration Compose a été validée avec Docker Compose 2.40.3. Les images Angular/Nginx et Spring Boot compilent, puis les services frontend, API et PostGIS ont démarré et passé leurs contrôles de santé. Les URL `localhost:4200/explorer?ville=Fes`, `localhost:4200/api/health` (via Nginx) et `localhost:8080/api/health` répondent en HTTP 200. La base fraîchement créée ne contient pas encore l’extrait national; lancer l’importeur ci-dessus pour remplir PostGIS.
