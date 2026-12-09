# Donnees OpenStreetMap du Maroc

## Import initial

Dans Kali/WSL, installe PostGIS, osm2pgsql et curl :

```bash
sudo apt install -y postgresql-18-postgis-3 osm2pgsql curl
sudo -u postgres psql -d maroc_balade -c 'CREATE EXTENSION IF NOT EXISTS postgis;'
```

Depuis la racine du depot :

```bash
chmod +x backend/scripts/osm/import-morocco.sh
backend/scripts/osm/import-morocco.sh
```

Le script telecharge l'extrait public Geofabrik dans `~/osm-data`, donc hors du depot. Il utilise osm2pgsql et PostGIS pour charger les lieux nommes du Maroc : parcs, jardins, plages, sites touristiques et culturels, points de vue, reserves naturelles et hebergements. Les objets portant un tag Wikidata `Q...` valide sont conserves dans `places.wikidata_id`; cet identifiant sert a rapprocher les sources sans se fier uniquement au nom ou a la distance. Le 9 decembre 2026, le reimport a synchronise 8 150 lieux OSM, dont 285 avec un identifiant Wikidata. Pour remplir ou actualiser ces identifiants, relancer l'import national.

`GET /api/places?lat=31.63&lon=-7.98&radius=8000` renvoie les lieux dans un rayon (metres). Le frontend envoie chaque recherche explicite au backend, qui interroge Nominatim avec un identifiant d'application, une restriction au Maroc, un cache en memoire de 500 requetes et un intervalle minimal d'une seconde. Il n'y a ni autocompletion ni requetes automatiques en lot. L'URL du fournisseur se configure avec `NOMINATIM_URL`. La politique est documentee sur [le site OSMF](https://operations.osmfoundation.org/policies/nominatim/).

Les donnees OSM sont sous licence ODbL. Conserver l'attribution visible `© OpenStreetMap contributors` et un lien vers [la licence ODbL](https://www.openstreetmap.org/copyright). Les categories cartographiques ne constituent jamais une evaluation de securite. L'extrait est une photographie des donnees au moment du telechargement ; il peut etre supprime et retelcharge pour actualiser les donnees avant un nouvel import.

## Signalements et moderation

Un signalement est rattache a un lieu, date, limite a 500 caracteres et enregistre avec l'etat `PENDING_REVIEW`. Les routes publiques n'exposent jamais le texte libre ; seuls les signalements valides et survenus dans les 30 derniers jours sont retournes sur la carte. Pour configurer la moderation, definir `MODERATION_API_KEY` avant le demarrage de Spring :

```bash
test -f .env || cp .env.example .env
# Remplace la valeur exemple de MODERATION_API_KEY dans .env avant le lancement.
bash backend/run-local.sh
```

La page `/moderation` permet d'ouvrir la file, consulter la categorie, la description et le point sur la carte, puis publier ou refuser. La cle n'est gardee qu'en memoire dans l'onglet. L'API `GET /api/admin/reports` et `PATCH /api/admin/reports/{id}?status=PUBLISHED` ou `REJECTED` restent proteges par `X-Moderation-Key`. Si la cle n'est pas configuree, la moderation est desactivee et aucun signalement ne peut etre publie. Le formulaire ne demande pas l'identite de la personne ; il demande de ne saisir aucune donnee personnelle dans le texte.
