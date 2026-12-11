# Parcours des sprints

## Priorité produit actualisée — 10 décembre 2026

La feuille « Master Product & Engineering Prompt » fournie par la propriétaire du projet remplace l’ordre des prochains sprints ci-dessous. Travailler un lot à la fois, sans démarrer les limites administratives avant l’expérience mobile.

| Lot | Priorité | État |
|---|---|---|
| 1 | Expérience voyageur mobile : carte, position locale, balade, aide et lieux de repli OSM | En cours — build vérifié; alertes individuelles sur signalements publiés et numéros sourcés intégrés; vérification visuelle et fonctionnelle finale à faire |
| 2 | Refonte visuelle, liste synchronisée, accessibilité et langues | En cours — revue visuelle mobile (390 px, FR/AR RTL) et desktop (1440 px) faite; pas de débordement horizontal. Catégories uniformisées, chargement et nombre de résultats annoncés. Validation avec lecteur d’écran réel restante |
| 3 | Signalements géolocalisés, agrégation prudente et transparence | À faire — dépend d’un modèle protégeant les contributeurs |
| 4 | Modération, contestation, retrait et journal d’audit | À faire |
| 5 | Tests, CI, sécurité et fiabilité | À faire |
| 6 | Performance, cache et mode réseau dégradé | À faire |
| 7 | Finition produit et préparation d’un pilote | À faire |

Les sprints historiques ci-dessous documentent l’apprentissage déjà réalisé. Leur ancien ordre futur (notamment les limites administratives) est remplacé par ces lots.

Sprints prévus sur deux semaines, à adapter selon le temps disponible. Chaque sprint doit produire un résultat visible et inclure un temps d'apprentissage. Le plan complet à transmettre à un autre assistant de développement, avec le contexte actuel et les critères de fin, est dans [CLAUDE-HANDOFF.md](CLAUDE-HANDOFF.md).

## Tableau de suivi

| Sprint | Sujet | État | Résultat attendu |
|---|---|---|---|
| 1 | Préparer l'atelier | Terminé | Dépôt Git, README, règles et backlog |
| 2 | Bases du web et TypeScript | Terminé | Page de présentation simple |
| 3 | Angular : fondations | Terminé | Interface initiale en composants |
| 4 | Angular : données et navigation | Terminé | Recherche et fiche de lieu |
| 5 | Carte Leaflet | Terminé | Fond de carte interactif, sans faux signalements |
| 6 | Recherche de ville | Terminé | Recentrer la carte sur les principales villes marocaines |
| 7 | Lieux OpenStreetMap | Terminé | Afficher des parcs et lieux touristiques issus d'OSM |
| 8 | Java : bases | Terminé | Modèles de lieux et signalements compilés |
| 9 | API Spring Boot | Terminé | API REST démarrée et endpoint de santé vérifié |
| 10 | PostgreSQL | Terminé | Lieux écrits et lus depuis PostgreSQL via JDBC |
| 11 | PostGIS et import national OSM | À vérifier | Le pipeline est écrit; l’import local a échoué et doit être relancé puis contrôlé |
| 12 | Intégration frontend/backend | À vérifier | Recherche nationale par nom via trigrammes Postgres; suggestions par trie, pile de retour, file Overpass et distances géographiques |
| 13 | Contributions et modération | En cours | Soumission, file privée de revue et publication protégée |
| 14 | Régions et limites administratives | À faire | Afficher les limites des régions et communes |
| 15 | Modération et confiance | À faire | Retrait, contestation, expiration et transparence |
| 16 | Identité et protection des données | À faire | Décider si des comptes sont nécessaires et minimiser les données |
| 17 | Qualité et actualisation des données | À faire | Imports reproductibles, provenance et dédoublonnage |
| 18 | Docker | En cours — Compose, images multi-étapes, PostGIS et import OSM conteneurisés; stack frontend/API/base vérifiée healthy. Import national documenté, pas encore lancé dans cette base locale | Environnement local reproductible |
| 19 | Qualité, mobile et accessibilité | À faire | Parcours fiables sur téléphone et clavier |
| 20 | Vérifications automatisées et intégration continue | À faire | Vérifier les changements avant leur livraison |
| 21 | Sécurité et préparation du déploiement | À faire | Configuration de production sûre et sauvegardable |
| 22 | Pilote et exploitation | À faire | Prototype documenté, observé et prêt pour des retours utilisateurs |

## Sprint 1 — Préparer l'atelier

### Objectif

Poser les fondations du projet et garder une trace claire des décisions avant de commencer l'application.

### Tâches

- [x] Vérifier le contenu initial du dossier.
- [x] Rédiger la description et les principes du projet.
- [x] Écrire le parcours prévisionnel des sprints.
- [x] Initialiser le dépôt Git.
- [x] Faire le premier commit.

### Critère de fin

Le projet a un dépôt Git initialisé, un README compréhensible et un backlog consultable. Aucun marqueur de sécurité réel n'est affiché à ce stade.

## Règles de travail par sprint

1. Choisir un objectif limité et des tâches terminables.
2. Garder les tâches dans les colonnes : À faire, En cours, À vérifier, Terminé.
3. À la fin, noter le résultat, les notions apprises et les obstacles rencontrés.
4. Réviser le sprint suivant à partir de ce bilan.

## Sprint 2 — Bases du web et TypeScript

### Objectif

Créer une première page responsive et comprendre comment HTML, CSS et JavaScript structurent une interface avant d'aborder Angular et TypeScript.

### Tâches

- [x] Créer la structure HTML sémantique.
- [x] Ajouter une mise en page responsive en CSS.
- [x] Ajouter une interaction de recherche simulée en JavaScript.
- [x] Installer Node.js dans Kali sous WSL pour compiler TypeScript et démarrer Angular.
- [x] Préparer une page HTML/CSS/JavaScript responsive à parcourir dans l'éditeur.

### Critère de fin

La page est prête à être affichée sur ordinateur et mobile, et le formulaire explique clairement que la recherche est simulée. Aucun lieu ou signalement réel n'est affiché.

## Sprint 3 — Angular : les fondations

### Objectif

Prendre la page d'exercice et la faire vivre dans un vrai composant Angular avec un peu de TypeScript.

### Tâches

- [x] Créer un workspace Angular avec Angular CLI 22.
- [x] Garder le prototype HTML séparé comme référence d'apprentissage.
- [x] Construire le composant d'accueil avec template et styles.
- [x] Déplacer l'interaction de recherche dans une méthode TypeScript.
- [x] Démarrer l'application avec `npm start` et ouvrir `http://localhost:4200`.

### Critère de fin

La page Angular s'affiche et la recherche simulée met à jour son message sans quitter la page.

## Bilan du Sprint 3

- Angular 22 et TypeScript 6 sont installés dans `frontend/app`.
- La page d'accueil est maintenant un composant Angular, avec une méthode TypeScript pour la recherche simulée.
- `npm run build` compile le projet.
- Le serveur de développement est lancé dans Kali sous WSL sur `http://localhost:4200`.

Le dépôt a reçu son premier commit. Le travail a depuis été publié sur GitHub; voir le dernier commit de la branche `main` pour l'état courant.

## Sprint 4 — Angular : données et navigation

### Objectif

Relier les pages avec le routeur Angular et préparer les parcours de recherche et de consultation d'une fiche.

### Tâches

- [x] Ajouter la navigation Accueil / Explorer.
- [x] Faire passer la ville recherchée vers la page Explorer avec un paramètre d'URL.
- [x] Créer une page Explorer avec une carte réservée et un état de recherche explicite.
- [x] Créer une route de détail pour une fiche d'exemple clairement fictive.
- [x] Compiler l'application avec `npm run build`.

### Critère de fin

La navigation relie l'accueil, Explorer et une fiche de démonstration ; le prototype indique clairement qu'il n'affiche pas de données réelles.

## Sprint 5 — Carte Leaflet

### Objectif

Remplacer la silhouette décorative par une carte interactive réelle centrée sur le Maroc.

### Tâches

- [x] Installer Leaflet et ses types TypeScript.
- [x] Créer un composant Angular réutilisable pour la carte.
- [x] Afficher les tuiles OpenStreetMap dans l'accueil et dans Explorer.
- [x] Ajouter les contrôles de zoom, l'échelle métrique et l'attribution visible.
- [x] Garder la carte sans marqueurs de sécurité tant qu'aucune donnée fiable n'est branchée.
- [x] Compiler l'application avec `npm run build`.

### Critère de fin

La carte du Maroc est navigable et l'attribution OpenStreetMap reste visible. Aucun signalement fictif n'est montré comme un fait.

## Sprint 6 — Recherche de ville

### Objectif

Permettre de rechercher une grande ville marocaine et de recentrer la carte sans envoyer de requêtes automatiques à un géocodeur public.

### Tâches

- [x] Ajouter une liste locale de villes et d'alias avec des coordonnées de centre-ville.
- [x] Normaliser accents et variantes de noms (Fès/Fez, Tanger/Tangier, etc.).
- [x] Recentrer et zoomer la carte sur la ville sélectionnée.
- [x] Afficher un marqueur neutre identifiant la ville sélectionnée.
- [x] Ajouter un état clair quand la ville n'est pas dans la liste.
- [x] Garder la recherche déclenchée par le formulaire, sans autocomplétion.
- [x] Compiler l'application avec `npm run build`.

### Critère de fin

Une ville reconnue recentre la carte. Le marqueur désigne uniquement la ville ; il ne signifie pas que le lieu est sûr.

## Sprint 7 — Lieux OpenStreetMap

### Objectif

Afficher près de la ville choisie les espaces verts, lieux touristiques, lieux culturels et plages que des contributeurs ont répertoriés dans OpenStreetMap.

### Tâches

- [x] Interroger Overpass autour de la ville sélectionnée, sur demande de l'utilisateur.
- [x] Limiter le rayon et le nombre de résultats.
- [x] Mettre les résultats en cache dans l'onglet pendant six heures et espacer les requêtes.
- [x] Afficher les lieux sur la carte et dans une liste avec leurs catégories et leur lien OSM.
- [x] Distinguer visuellement les catégories et expliquer qu'elles ne sont pas un score de sécurité.
- [x] Prévoir un état de chargement, un message d'erreur et une relance manuelle.
- [x] Compiler l'application avec `npm run build`.

### Critère de fin

Après la recherche d'une ville, la carte et la liste montrent les lieux OpenStreetMap trouvés dans un rayon de 8 km. Les résultats restent attribués à OpenStreetMap et ne sont jamais présentés comme une garantie de sécurité.

## Sprint 8 — Java : modèles du domaine

### Objectif

Apprendre les classes, les énumérations, les objets immuables et la validation en modélisant les informations principales de l'application.

### Tâches

- [x] Modéliser un point géographique avec validation des coordonnées.
- [x] Modéliser un lieu avec catégorie, source et date de mise à jour.
- [x] Modéliser un signalement daté séparément du lieu.
- [x] Ajouter les catégories de signalement et les états de modération.
- [x] Installer JDK 21 et Maven dans Kali.
- [x] Compiler les modèles Java avec `mvn compile`.

### Critère de fin

Les classes compilent avec JDK 21. Les signalements commencent en attente de modération et ne changent pas directement la catégorie du lieu.

## Bilan du Sprint 8

- JDK 21 et Maven sont installés dans Kali sous WSL.
- Les modèles Java du domaine compilent avec Maven.
- Les signalements commencent en attente de modération, séparément des catégories des lieux.

## Sprint 9 — API Spring Boot

### Objectif

Démarrer un backend Java accessible en HTTP et comprendre le rôle d'un contrôleur REST.

### Tâches

- [x] Ajouter Spring Boot et le serveur web au projet Maven.
- [x] Créer le point d'entrée de l'application.
- [x] Ajouter `GET /api/health` qui renvoie un JSON simple.
- [x] Compiler et démarrer l'API dans Kali.
- [x] Appeler le endpoint avec `curl`.

### Critère de fin

Le backend démarre sur le port 8080 et `GET /api/health` renvoie un état `ok`.

## Bilan du Sprint 9

- L'API Spring Boot démarre avec Java 21 et Maven.
- `GET /api/health` renvoie `{"application":"maroc-en-balade","status":"ok"}`.
- La prochaine étape est de préparer le stockage PostgreSQL avant de relier les lieux à la carte.


## Sprint 10 — PostgreSQL

### Objectif

Installer PostgreSQL, comprendre le schéma relationnel et lire les lieux depuis l'API Java.

### Tâches

- [x] Installer PostgreSQL 18 dans Kali sous WSL et démarrer le service.
- [x] Créer la base `maroc_balade` et l'utilisateur applicatif `maroc_app`.
- [x] Créer la table `places` avec contraintes de coordonnées et de catégorie.
- [x] Lire les lieux avec `GET /api/places` via `JdbcTemplate`.
- [x] Garder la création libre de lieux hors de l’API publique; charger les lieux ouverts via l’import OSM.
- [x] Vérifier la connexion, la création du schéma et la réponse `[]` quand la table est vide.
- [x] Garder le démarrage sans PostgreSQL possible si le profil `postgres` n'est pas activé.

### Critère de fin

Avec le profil `postgres`, l'API se connecte à la base, initialise le schéma et renvoie les lieux depuis PostgreSQL.

## Bilan du Sprint 10

- PostgreSQL 18 est installé et le service est démarré dans Kali sous WSL.
- La base `maroc_balade` et l'utilisateur `maroc_app` sont créés.
- Le profil PostgreSQL démarre, initialise `places` et `GET /api/places` renvoie une liste JSON.
- Pour la suite : ajouter la recherche géographique avec PostGIS.
## Sprint 12 — Intégration frontend/backend

### Objectif

Afficher dans Explorer les lieux persistés dans PostgreSQL, en complément des résultats OpenStreetMap récupérés à la demande.

### Tâches

- [x] Charger `GET /api/places` depuis Angular.
- [x] Filtrer les lieux à moins de 8 km de la ville choisie avec la requête géographique PostGIS.
- [x] Convertir catégories et coordonnées au format de la carte Leaflet.
- [x] Combiner les deux sources et retirer les doublons par nom normalisé.
- [x] Gérer les erreurs partielles quand une source est indisponible.
- [x] Autoriser CORS depuis `http://localhost:4200` et compiler Angular.
- [ ] Vérifier visuellement les marqueurs sur la page Explorer.

### Critère de fin

Les lieux de la base apparaissent dans la liste et sur Leaflet pour la ville correspondante, avec l'attribution de la source.

## Implémentation Sprint 11 — PostGIS et données nationales

- Extension PostGIS activée sur PostgreSQL.
- Colonne géographique en EPSG:4326 et index spatiaux ajoutés à `places`.
- Import public Geofabrik complet du Maroc, filtré avec osm2pgsql Flex. Le pipeline est présent mais l’import doit être relancé et vérifié dans l’environnement Docker; ne pas considérer la base comme préremplie.
- Endpoint `GET /api/places?lat=...&lon=...&radius=...` ajouté pour limiter la réponse à un rayon donné.
- Données téléchargées conservées hors du dépôt ; méthode, attribution ODbL et limites de Nominatim détaillées dans `docs/OSM-DATA.md`.

## État Sprint 12 — Recherche sur tout le Maroc

- Recherche d'une localité hors de la liste des 11 centres prédéfinis via Nominatim, restreinte au Maroc et mise en cache par session.
- Rayon de 8 km recherché côté serveur dans PostGIS ; Marrakech renvoie jusqu'à 500 résultats proches et Tanger 186 au moment de la vérification.
- Build Angular et compilation Maven réussis. Vérification visuelle de la carte encore à faire.
