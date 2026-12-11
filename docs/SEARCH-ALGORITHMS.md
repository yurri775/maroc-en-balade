# Recherche nationale et structures de données

La recherche couvre le Maroc, mais la carte montre les lieux autour de la commune choisie selon le rayon sélectionné. Une commune affichée en exemple dans une URL, comme Fès, ne limite pas le dataset national.

## Algorithmes utilisés

| Besoin | Structure ou algorithme | Coût attendu | Emplacement |
| --- | --- | --- | --- |
| Suggestions de communes au fil de la saisie | Trie construit depuis les noms français, arabes et les noms avec région | Construction O(T), recherche O(m + v), où T est la longueur cumulée des noms, m le préfixe et v les candidats examinés pour produire jusqu’à 8 résultats | `MoroccoCommunesService` |
| Correspondance exacte d’une commune | Table de hachage `Map` par nom normalisé | O(1) moyen après indexation | `MoroccoCommunesService` |
| Recherche nationale de lieux | Trigrammes PostgreSQL (`pg_trgm`) avec index GIN; rang exact, préfixe puis similarité | Index texte et limite de 40 réponses | `/api/places/search`, `PlaceRepository` |
| Résultats visibles | Liste filtrée par catégorie et texte | O(n) sur les résultats déjà chargés; le navigateur ne parcourt pas le dataset OSM entier | `ExplorerPage` |
| Retour à la commune précédente | Pile LIFO bornée à 10 recherches | O(1) pour ajouter ou retirer une entrée (taille bornée) | `ExplorerPage` |
| Appels Overpass | File FIFO, une requête à la fois, intervalle minimal d’une seconde | O(1) pour mettre en file; prévient les rafales concurrentes | `OpenStreetMapPlaceService` |
| Recherche spatiale dans PostGIS | Index GiST sur géométrie/géographie et `ST_DWithin` | Réduction des candidats par l’index avant calcul des distances | `schema.sql`, `PlaceRepository` |
| Distances sur la Terre | Formule de Haversine, avec borne numérique de son terme intermédiaire | O(1) par paire de coordonnées | `geo-distance.ts` |
| Photos des lieux | Fichier/catégorie Commons d’OSM, image P18, puis catégorie Commons P373/sitelink de l’élément Wikidata exact | Chargement par lots, cache mémoire, aucune image de remplacement | `PlacePhotoService` |

La liste de résultats reste une liste, l’historique est une pile car le bouton revient au dernier lieu consulté, et la file protège le service Overpass des appels simultanés. Les index spatiaux restent côté base : rapatrier tout le Maroc dans le navigateur serait lent et inutile.

Chaque fiche tente d’obtenir une photo depuis les références propres à cet objet OSM ou à son élément Wikidata; une catégorie Commons reliée à l’objet exact peut compléter une image P18 manquante. L’interface montre crédit et licence avec un lien vers le fichier. La couverture reste limitée par les références renseignées par la communauté; les lieux sans lien fiable restent sans photo plutôt que d’afficher une image générique.

## Suite à construire

La recherche par nom de lieu interroge maintenant l’index trigramme national avec un délai de saisie, annule les requêtes obsolètes et place les résultats sur la carte. Elle nécessite l’import OSM terminé. La suite pourra ajouter une pagination explicite, des filtres côté API et des mesures de performance avec un dataset réellement chargé.
