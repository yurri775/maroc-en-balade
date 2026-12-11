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

Le script telecharge l'extrait public Geofabrik dans `~/osm-data`, donc hors du depot. Dans Docker Compose, le fichier PBF est conserve dans le volume `morocco-osm-data`. L’importeur utilise osm2pgsql et PostGIS pour charger les lieux nommes du Maroc : parcs, jardins, plages, sites touristiques et culturels, points de vue, reserves naturelles et hebergements. Les objets portant un tag Wikidata `Q...` valide sont conserves dans `places.wikidata_id`. La base n’est pas préremplie par le dépôt : après un import réussi, vérifie les nombres retournés par le script et la réponse de `GET /api/places`. Les chemins ouverts sont ignorés, car la table de lieux attend une géométrie ponctuelle; les nœuds et les chemins fermés (aires) fournissent les repères importés.

Un tag `wikimedia_commons` directement porté par l’objet OSM est conservé dans `places.wikimedia_commons` (fichier) ou `places.wikimedia_commons_category` (catégorie Commons).

Chaque fiche de lieu cherche une photo liée à cet objet précis : fichier ou catégorie Commons indiqué sur l’objet OSM, image `P18` de sa fiche Wikidata, puis photos de la catégorie Commons (`P373` ou sitelink Commons) du même élément. Le navigateur récupère miniature, crédit et licence depuis Wikimedia Commons. Si le lieu n’a aucune de ces références ou si l’API est indisponible, la fiche reste visible sans photo; aucune image générique n’est substituée. La couverture dépend donc des références réellement renseignées dans OSM/Wikidata/Commons.

`GET /api/places?lat=31.63&lon=-7.98&radius=8000` renvoie les lieux dans un rayon (metres). Le frontend envoie chaque recherche explicite au backend, qui interroge Nominatim avec un identifiant d'application, une restriction au Maroc, un cache en memoire de 500 requetes et un intervalle minimal d'une seconde. Il n'y a ni autocompletion ni requetes automatiques en lot. L'URL du fournisseur se configure avec `NOMINATIM_URL`. La politique est documentee sur [le site OSMF](https://operations.osmfoundation.org/policies/nominatim/).

Les donnees OSM sont sous licence ODbL. Conserver l'attribution visible `© OpenStreetMap contributors` et un lien vers [la licence ODbL](https://www.openstreetmap.org/copyright). Les categories cartographiques ne constituent jamais une evaluation de securite. L'extrait est une photographie des donnees au moment du telechargement ; il peut etre supprime et retelcharge pour actualiser les donnees avant un nouvel import.

## Signalements et moderation

Un signalement est rattache a un lieu, date, limite a 500 caracteres et enregistre avec l'etat `PENDING_REVIEW`. Les routes publiques n'exposent jamais le texte libre ; seuls les signalements valides et survenus dans les 30 derniers jours sont retournes sur la carte. L’interface Nginx limite les envois `POST /api/reports` à 10 par minute et par adresse IP (avec une courte marge pour les rafales). Pour configurer la moderation, definir `MODERATION_API_KEY` avant le demarrage de Spring :

```bash
test -f .env || cp .env.example .env
# Remplace la valeur exemple de MODERATION_API_KEY dans .env avant le lancement.
bash backend/run-local.sh
```

La page `/moderation` permet d'ouvrir la file, consulter la categorie, la description et le point sur la carte, puis publier ou refuser. La cle n'est gardee qu'en memoire dans l'onglet. L'API `GET /api/admin/reports` et `PATCH /api/admin/reports/{id}?status=PUBLISHED` ou `REJECTED` restent proteges par `X-Moderation-Key`. Si la cle n'est pas configuree, la moderation est desactivee et aucun signalement ne peut etre publie. Le formulaire ne demande pas l'identite de la personne ; il demande de ne saisir aucune donnee personnelle dans le texte.
