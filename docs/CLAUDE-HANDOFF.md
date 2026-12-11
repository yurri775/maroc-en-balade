# Brief complet à transmettre à Claude — Maroc en balade

Ce document est un point de départ autonome pour poursuivre le projet sprint par sprint. Il décrit l'application, l'état constaté du dépôt, les règles produit et la feuille de route complète. Les fichiers du dépôt restent la source de vérité si cet état évolue.

## Mise à jour prioritaire — Master Product & Engineering Prompt

La propriétaire a fourni le prompt produit et technique complet le 10 décembre 2026. Il réordonne le travail : commencer par le **Lot 1, l’expérience mobile du voyageur**, et remettre à plus tard les limites administratives. La carte est un compagnon de découverte et d’information contextuelle; elle ne prédit pas la criminalité et ne promet jamais qu’un lieu est sûr.

Ordre des lots : (1) parcours mobile, position et balade locales, aide et lieux de repli cartographiés; (2) design, carte/liste, accessibilité et langues; (3) signalements et transparence avec agrégation respectueuse de la vie privée; (4) modération, contestation et audit; (5) qualité, tests et CI; (6) performance et réseau dégradé; (7) finition et préparation d’un pilote. Un lot doit être vérifié et documenté avant d’en commencer un autre.

Règles impératives : aucune zone « verte » indiquant la sécurité, aucun score ou qualificatif de quartier dangereux; zones grises si données insuffisantes, et avertissements visuels distincts seulement après des seuils transparents et une modération explicite. Afficher la période, le nombre de témoignages, leur fraîcheur, leur statut et leurs limites, avec la mention : « Ces informations reposent sur des témoignages subjectifs et ne constituent pas une garantie de sécurité. » La position GPS reste sur l’appareil; aucun historique ni envoi automatique. Les lieux de repli OSM ne garantissent ni ouverture ni accès. Ne pas inventer de numéros d’urgence : toute publication nécessite une source officielle et une date de vérification. Les données fictives doivent rester clairement étiquetées et séparées.

### État du Lot 1

Le travail local en cours ajoute à Explorer une carte plein écran sur mobile, la recherche de lieux par nom/catégorie, une demande de position sur action, un suivi de balade local avec arrêt, le partage explicite d’un lien, un état hors ligne, l’accès aux réglages/langue et des lieux OSM (hébergements, cafés, pharmacies, police, gares). Les distances d’aide sont calculées dans le navigateur; la coordonnée GPS n’est pas envoyée à notre API. L’affichage prévient que les tuiles peuvent révéler une zone au fournisseur cartographique et qu’aucun lieu OSM ne garantit l’ouverture ou l’accès.

Vérifications : build Angular réussi; captures Edge inspectées en 390×844 et 1440×900; états hors ligne, position simulée, arrêt de suivi et distance locale vérifiés dans le navigateur. API `/api/health` et recherche PostGIS autour de Marrakech ont répondu 200 avec PostgreSQL démarré. L’autorisation GPS réelle est refusée par Edge dans cet environnement; le message de repli vers la recherche manuelle a été vérifié. Le script `npm test` ne peut pas s’exécuter car aucune cible de test Angular n’est déclarée; aucun fichier de test frontend n’existe. Le build garde l’avertissement CommonJS de Leaflet.

Le Lot 1 reste **en cours**. Une alerte individuelle s’affiche pendant la balade pour un signalement récemment publié et modéré, si celui-ci se trouve dans le rayon de recherche choisi; elle rappelle le caractère subjectif du témoignage et ne qualifie pas le quartier. L’interface donne Police 19 et Protection civile 15 avec des liens vers les sources officielles, vérifiées le 10/12/2026. Vérifier l’alerte avec un signalement synthétique en environnement de développement et refaire les captures mobile/desktop avant de clôturer. Les traductions et le RTL sont prévus au Lot 2. À la dernière vérification, `main` est au commit `c4ede45`; les changements du Lot 2 sont locaux et non publiés. Ne pas pousser ni déployer sans autorisation explicite.

### État du Lot 2

La sélection est synchronisée entre la liste et les repères Leaflet : choisir un lieu dans la liste centre la carte et ouvre sa fiche; cliquer ou activer au clavier un repère met à jour la sélection. Les actions exposent leur état via `aria-pressed`, avec focus visible, lien d’évitement et instructions clavier sur la carte. Les parcours, états, messages d’aide, urgences, formulaires, alertes et fenêtres de carte sont traduits en français, anglais, espagnol et arabe; le RTL s’active en arabe et le choix est mémorisé sur l’appareil. Les traductions sont séparées dans un chunk chargé à la demande. Les catégories affichées sont uniformisées selon leur type et localisées. La revue Edge a couvert le mobile 390×844 en français et arabe RTL, ainsi que le desktop 1440×900; aucune vue ne déborde horizontalement. Le chargement et le nombre de résultats sont annoncés avec des régions de statut. Reste à valider au clavier et avec un lecteur d’écran réel : le module de pilotage navigateur requis (`node_repl`) n’est pas disponible dans cette session. Le build conserve l’avertissement CommonJS de Leaflet.

## 1. Le projet

**Maroc en balade** est une carte interactive du Maroc destinée aux habitants et aux visiteurs. Elle aide à découvrir des lieux répertoriés dans des données ouvertes et à consulter des signalements communautaires récents après modération.

Les lieux touristiques, espaces verts et plages ne sont pas des évaluations de sécurité. Un lieu n'est jamais présenté comme sûr ou dangereux sur la seule base de sa catégorie, de sa popularité ou de données démographiques. Un signalement décrit un témoignage situé dans le temps et l'espace; il ne représente pas à lui seul le niveau de risque général d'un quartier.

## 2. État de départ constaté

- Dépôt GitHub : `https://github.com/yurri775/maroc-en-balade`, branche `main`.
- Dernier commit publié de référence : `ceccaa5` — `Containerize the Morocco map stack`.
- Pile actuelle en migration : Angular 22 et TypeScript, MapLibre GL JS avec PMTiles locales, Java 21 et Spring Boot, PostgreSQL avec PostGIS.
- Frontend : accueil, explorateur, carte interactive, filtres de lieux, pages de signalement et de modération.
- Données de lieux : pipeline national OpenStreetMap/Geofabrik; la base de l’environnement local n’est pas encore remplie, car le dernier import a échoué sur des chemins OSM ouverts. Le script a été corrigé localement, mais doit encore être reconstruit, relancé et contrôlé. Overpass complète les résultats à la demande; Private.coffee sert de repli. Les réponses PostgreSQL sont filtrées géographiquement.
- Recherche : villes et géocodage restreint au Maroc; rayon réglable; filtre par région; liste locale des 1 503 communes avec recherche sensible aux accents et aux noms arabes. La liste est épinglée au commit `4ec363333fea43e712820e20f59532bac5df0b07` de `zkousama/morocco-communes`.
- Algorithmes de recherche : suggestions des communes par trie et index exact par table de hachage; recherche nationale par trigrammes PostgreSQL; historique LIFO borné; file FIFO des requêtes Overpass; index spatiaux GiST/PostGIS; distances Haversine avec garde numérique. Voir `docs/SEARCH-ALGORITHMS.md`.
- Signalements : liés à un lieu, date récente, état initial en attente; seuls les signalements publiés par la modération et encore récents sont publics. La modération utilise une clé d'administration. Vérifier le code et la documentation avant d'étendre ce flux.
- Attribution : OpenStreetMap/ODbL et HCP/CC BY 4.0 sont affichés ou documentés selon les champs utilisés. Les photos et autres sources ont des licences distinctes à vérifier.
- État de construction des versions locales modifiées : à revérifier après les corrections en cours. Une compilation ne remplace pas une vérification visuelle ni des vérifications métier.

### État officiel des sprints

Les sprints historiques restent documentés plus bas. Le Master Product & Engineering Prompt les réordonne : terminer le Lot 1 avant de passer au Lot 2; les limites administratives ne sont plus la prochaine priorité.

## 3. Règles à respecter pendant toute l'évolution

1. Lire `README.md`, `docs/SPRINTS.md`, `docs/OSM-DATA.md`, `docs/GITHUB-DATA-SOURCES.md` et les instructions de dépôt avant de modifier le code.
2. Inspecter le dépôt courant et son état Git avant chaque sprint. Ne pas remplacer une fonctionnalité existante sans raison vérifiable.
3. Réaliser un sprint à la fois : expliquer son but, livrer le résultat, vérifier ses critères, noter ce qui a été appris et actualiser les documents avant de passer au suivant.
4. Ne jamais fabriquer de signalements ou de données de sécurité. Ne pas créer de score de sécurité à partir des catégories, de la population, des avis touristiques ou de l'absence de signalements.
5. Garder les signalements séparés des lieux. Afficher leur date, leur statut de modération et leur portée limitée. Prévenir les abus, le doxxing et l'inclusion d'informations personnelles.
6. Documenter pour chaque jeu de données l'URL amont, la date ou version, les champs réutilisés, la licence, l'attribution, la transformation et la déduplication.
7. Respecter les politiques des services OSM (tuiles, Overpass, Nominatim). Mettre en cache et limiter les requêtes. Prévoir un état dégradé lorsque la source externe est indisponible.
8. Ne pas afficher ni committer `.env`, secrets, clés, données privées, `node_modules`, `dist`, dumps de base ou gros téléchargements temporaires.
9. Sauvegarder la base avant toute migration destructive. Ne pas réimporter ou purger les données de l'utilisateur sans vérifier les effets.
10. Ne pas publier, déployer, créer de ressource payante ou modifier un compte externe sans autorisation explicite. Le dépôt GitHub existe déjà; ne pas en créer un second.
11. Expliquer les changements en français simple : fichiers touchés, décisions, commandes de vérification, résultat et limites restantes.

## 4. Parcours des sprints

Chaque sprint dure environ deux semaines, mais son périmètre doit être réduit si ses critères ne peuvent pas être atteints proprement dans ce temps. Les sprints terminés sont un historique; ne les rejouer que si une régression ou une lacune est démontrée.

### Sprint 1 — Préparer l'atelier — Terminé

**Objectif :** organiser le dépôt, les principes du produit, le README et le parcours d'apprentissage.

**Livrables :** dépôt Git, description du produit, règles de données, documentation et suivi des sprints.

### Sprint 2 — Bases du web et TypeScript — Terminé

**Objectif :** créer et comprendre une première interface HTML/CSS/JavaScript responsive, puis installer l'environnement Node dans Kali/WSL.

**Livrables :** prototype `frontend/basics`, recherche de démonstration explicitement simulée et environnement Node prêt.

### Sprint 3 — Angular : fondations — Terminé

**Objectif :** migrer l'interface d'exercice dans Angular et comprendre les composants, templates et méthodes TypeScript.

**Livrables :** application Angular dans `frontend/app`, accueil et commande de développement documentée.

### Sprint 4 — Angular : données et navigation — Terminé

**Objectif :** structurer les routes et les parcours Accueil, Explorer et fiche de lieu.

**Livrables :** navigation Angular, passage de la localité par URL, fiche de démonstration clairement fictive.

### Sprint 5 — Carte Leaflet — Terminé

**Objectif :** remplacer la carte décorative par une carte libre et interactive centrée sur le Maroc.

**Livrables :** tuiles OpenStreetMap, zoom, échelle, attribution et aucun faux signalement présenté comme réel.

### Sprint 6 — Recherche de ville — Terminé

**Objectif :** recentrer la carte sur les villes marocaines sans géocodage automatique.

**Livrables :** villes et alias locaux, normalisation des accents, marqueur neutre et états de recherche.

### Sprint 7 — Lieux OpenStreetMap — Terminé

**Objectif :** afficher les lieux cartographiques utiles autour de la localité demandée.

**Livrables :** Overpass à la demande, rayon et nombre plafonnés, cache, attribution, filtres, erreurs et relance.

### Sprint 8 — Java : modèles du domaine — Terminé

**Objectif :** modéliser les lieux, coordonnées, catégories et signalements avec validation.

**Livrables :** modèles Java compilables et état initial des signalements distinct des catégories de lieux.

### Sprint 9 — API Spring Boot — Terminé

**Objectif :** démarrer le backend HTTP et fournir un point de santé.

**Livrables :** application Spring Boot, contrôleurs REST et `GET /api/health`.

### Sprint 10 — PostgreSQL — Terminé

**Objectif :** connecter le backend à une base relationnelle et persister les lieux.

**Livrables :** schéma, contraintes, lectures et créations de lieux, configuration de développement.

### Sprint 11 — PostGIS et import national OSM — À vérifier

**Objectif :** couvrir l'ensemble du Maroc et rechercher les lieux par proximité.

**Livrables :** extension PostGIS, index spatiaux et pipeline Geofabrik/osm2pgsql. L’import complet n’est pas validé dans la base locale actuelle.

### Sprint 12 — Intégration frontend/backend — À vérifier

**Objectif :** garantir que l'API PostGIS, les lieux stockés, Overpass et la carte affichent des résultats cohérents.

**Tâches :**

- Vérifier visuellement les recherches dans Explorer pour plusieurs villes et une commune rurale.
- Confirmer que le rayon choisi est transmis à toutes les sources, que le plafond de résultats est compréhensible et que les compteurs correspondent à la liste affichée.
- Vérifier le dédoublonnage par identifiant OSM/Wikidata, puis par nom normalisé et proximité; ne pas fusionner deux lieux distincts qui ont le même nom.
- Vérifier les états « source indisponible », « résultats partiels », « aucun résultat » et le bouton de relance.
- Vérifier l'attribution dans la carte, les fiches et les résultats de chaque source.
- Corriger la documentation qui affirme encore que le Sprint 12 est en cours alors que son statut actuel est « à vérifier ».

**Critère de fin :** un parcours de recherche complet est vérifié de l'interface à PostGIS; les doublons, erreurs et attributions sont traités sans masquer les limites des données.

### Sprint 13 — Contributions et modération — En cours

**Objectif :** rendre le cycle de signalement sûr et compréhensible, de la soumission à la décision humaine.

**Tâches :**

- Vérifier la validation de catégorie, lieu, texte et date; refuser les dates futures et les dates trop anciennes.
- Confirmer qu'un signalement reste privé en attente et n'altère jamais la couleur ou la catégorie du lieu.
- Parcourir la file de modération, ouvrir le contexte géographique, publier ou refuser et afficher un résultat clair à l'auteur.
- Vérifier que les routes publiques ne révèlent pas les textes en attente, les clés ou des informations d'administration.
- Réduire les risques de données personnelles dans les descriptions et fournir des consignes simples dans le formulaire.
- Documenter l'expiration des signalements publiés et les responsabilités de la modération.

**Critère de fin :** chaque état du cycle a un résultat visible et cohérent; seul un contenu examiné est public, avec sa date et son statut.

### Sprint 14 — Régions et limites administratives — À faire

**Objectif :** montrer visuellement les zones de région et de commune choisies, à partir de limites ouvertes et attribuées.

**Tâches :**

- Inspecter le GeoJSON de `zkousama/morocco-communes` épinglé au commit `4ec363333fea43e712820e20f59532bac5df0b07` et ses licences ODbL.
- Décider de la distribution des limites : ressources locales ou chargement à la demande avec cache, en documentant le compromis de taille et de disponibilité.
- Dessiner les limites des 12 régions, puis les limites des communes de la région sélectionnée; mettre en évidence la commune choisie sans utiliser le vert/rouge comme jugement de sécurité.
- Garder les lieux et signalements lisibles au-dessus des contours; permettre de fermer les popups et cliquer un contour sans bloquer la carte.
- Gérer les erreurs réseau et la limite manquante de Sidi Mohamed Benmansour : la source n'a pas de contour fermé pour 1 des 1 503 communes. Ne jamais inventer ce polygone.
- Ajouter une attribution visible aux données HCP et aux limites OSM; expliquer la couverture incomplète.

**Critère de fin :** le choix d'une région affiche ses communes, le choix d'une commune met son contour en évidence, les sources sont créditées et l'absence d'une limite est explicitement gérée.

### Sprint 15 — Modération et confiance — À faire

**Objectif :** donner aux visiteurs le contexte nécessaire pour interpréter les témoignages et permettre leur correction ou leur retrait.

**Tâches :**

- Concevoir un modèle d'état clair : en attente, publié, refusé, expiré et retiré; conserver dates de soumission, événement et décision.
- Ajouter un mécanisme de contestation/retrait avec une procédure de revue et un journal minimal de décision.
- Éviter les agrégats trompeurs : pas de « score sûr/dangereux » calculé depuis quelques signalements.
- Montrer un avertissement compréhensible sur l'ancienneté, la portée et la nature subjective d'un témoignage.
- Définir les règles de conservation et de suppression des descriptions.

**Critère de fin :** un utilisateur comprend ce que le signalement affirme, quand il s'est produit, qu'il a été modéré et comment le faire corriger ou retirer.

### Sprint 16 — Identité et protection des données — À faire

**Objectif :** décider si des comptes sont réellement nécessaires et protéger les auteurs sans collecter trop de données.

**Tâches :**

- Évaluer si le compte apporte une fonction indispensable. Garder les contributions anonymes si elles peuvent être modérées sans compte.
- Si l'authentification est retenue, documenter d'abord les rôles, la récupération d'accès, les sessions, la suppression de compte et les menaces.
- Ne pas stocker de pièce d'identité ni de localisation personnelle non nécessaire.
- Rédiger les notices de confidentialité, les durées de conservation, la procédure d'export/suppression et les limites du service.
- Protéger les données d'administration distinctement des contributions publiques.

**Critère de fin :** chaque donnée personnelle collectée a une nécessité, une durée et une procédure de suppression documentées; l'absence de compte reste une option si elle réduit le risque.

### Sprint 17 — Qualité et actualisation des données — À faire

**Objectif :** maintenir un jeu national utile, à jour, dédoublonné et traçable.

**Tâches :**

- Définir une cadence réaliste de mise à jour des imports OSM; rendre le processus reproductible et idempotent.
- Conserver pour chaque enregistrement sa source, son identifiant externe, son horodatage ou millésime et les attributs de licence nécessaires.
- Dédupliquer avec identifiants stables avant noms et proximité; documenter les faux positifs connus.
- Mesurer la couverture par région et catégorie afin de montrer les lacunes sans transformer l'absence de POI en jugement de sécurité.
- Documenter les sources complémentaires candidates et leur licence avant import; ne pas ajouter en masse un jeu non contrôlé.

**Critère de fin :** un import peut être rejoué sans créer de doublons et l'application permet de retrouver la provenance et la fraîcheur des informations affichées.

### Sprint 18 — Docker — À faire

**Objectif :** démarrer le frontend, le backend et PostGIS localement sans installation manuelle spécifique.

**Tâches :**

- Écrire un `compose.yaml` avec images maintenues, volumes persistants, réseau interne et healthchecks.
- Garder tous les mots de passe et clés dans `.env`; livrer uniquement `.env.example` avec des valeurs factices.
- Ajouter les commandes de démarrage, arrêt, logs, migration et import initial; ne pas déclencher de réimport destructif au démarrage.
- Documenter l'espace disque, les ports et la sauvegarde/restauration de PostgreSQL.

**Critère de fin :** une nouvelle machine peut lancer l'application à partir du dépôt et d'une configuration locale décrite, sans données secrètes dans Git.

### Sprint 19 — Qualité, mobile et accessibilité — À faire

**Objectif :** rendre les parcours essentiels utilisables sur téléphone, clavier et technologies d'assistance.

**Tâches :**

- Vérifier la recherche, la liste et la carte aux tailles mobile/tablette/ordinateur.
- Ajouter focus visible, ordre clavier, labels et annonces d'état sans imposer l'interaction uniquement par carte.
- Vérifier contraste, taille des cibles, zoom, formulaires, erreurs et popups.
- Permettre de consulter la liste des lieux et signalements même si la carte ne se charge pas.
- Corriger les textes incohérents, accents, consignes et états de chargement.

**Critère de fin :** les tâches clés fonctionnent sans souris et sur écran étroit; la liste fournit une alternative textuelle aux marqueurs.

### Sprint 20 — Vérifications automatisées et intégration continue — À faire

**Objectif :** détecter automatiquement les régressions avant de livrer des changements.

**Tâches :**

- Ajouter des tests ciblés aux règles de validation du backend, au filtre géospatial, au dédoublonnage et aux cycles de modération.
- Ajouter des tests Angular pour la recherche, les états d'erreur, les filtres et les réponses asynchrones.
- Éviter les tests fragiles dépendant d'Overpass, Nominatim ou d'un autre service en direct; utiliser des réponses contrôlées.
- Ajouter un workflow CI pour compilation frontend, compilation backend, tests et vérification de format.
- Documenter comment lancer les vérifications localement.

**Critère de fin :** la CI donne un résultat lisible sur une nouvelle modification et échoue quand une règle essentielle est cassée.

### Sprint 21 — Sécurité et préparation du déploiement — À faire

**Objectif :** préparer un environnement de production sans exposer clés, base de données ou fonctions de modération.

**Tâches :**

- Séparer les configurations locales, staging et production; externaliser secrets et URL.
- Revoir CORS, validation d'entrées, contrôle d'accès admin, protections anti-abus, limites de requêtes et journaux sans données sensibles.
- Activer HTTPS, sauvegardes chiffrées, restauration testée, migrations contrôlées, healthchecks et alertes.
- Vérifier les dépendances, licences, versions supportées, coûts et politique de conservation avant de choisir un hébergeur.
- Faire un déploiement de staging et documenter rollback et incident.

**Critère de fin :** staging fonctionne avec des secrets hors dépôt, une base inaccessible publiquement, une restauration documentée et un rollback faisable.

### Sprint 22 — Pilote et exploitation — À faire

**Objectif :** ouvrir un prototype limité, recueillir des retours et établir une routine d'exploitation.

**Tâches :**

- Définir qui peut participer, comment signaler un abus, comment modérer et comment contacter l'équipe.
- Publier les limites de couverture, les licences, la méthodologie de données et le sens des couleurs.
- Mettre en place des métriques techniques minimales sans suivre les déplacements personnels.
- Recueillir des retours structurés, classer les problèmes et publier une feuille de correction.
- Préparer notes de version, guide contributeur, page de statut et calendrier d'actualisation.

**Critère de fin :** un petit groupe peut utiliser le service; l'équipe sait surveiller sa disponibilité, traiter un abus et mettre à jour les données.

## 5. Définition finale de « prêt »

Le projet n'est prêt pour un lancement public que lorsque :

- le parcours de recherche, carte, lieux et signalements est vérifié de bout en bout;
- les données ont une provenance, une licence, une date et des limites visibles;
- aucun signalement en attente n'est public et aucune catégorie de lieu n'est présentée comme une garantie de sécurité;
- les rôles de modération, la suppression et la réponse aux abus sont définis;
- le service est utilisable sur mobile et sans dépendre uniquement de la carte;
- les configurations de déploiement, sauvegarde, restauration et rollback ont été vérifiées;
- la documentation permet à une nouvelle personne de lancer, maintenir et modérer l'application.

## 6. Prompt prêt à copier dans Claude

```text
Tu es chargé de poursuivre le projet « Maroc en balade » à partir du dépôt GitHub déjà cloné. Lis d'abord docs/CLAUDE-HANDOFF.md, README.md, docs/SPRINTS.md, docs/OSM-DATA.md et docs/GITHUB-DATA-SOURCES.md, puis inspecte le code et l'état Git réel. Ne te fie pas à un ancien résumé si le dépôt montre autre chose.

Ton objectif est de réaliser le plan complet sprint par sprint, pas de réécrire l'application à partir de zéro. Commence par terminer les vérifications restantes des Sprints 12 et 13, puis prends les Sprints 14 à 22 dans l'ordre. Pour chaque sprint : annonce le but, réalise le travail, vérifie les critères, mets à jour le suivi et explique en français ce qui a changé et ce qui reste.

Respecte strictement les règles du brief : aucune donnée de sécurité inventée, aucun score de sécurité calculé depuis les catégories ou l'absence de signalements, aucune information personnelle inutile, licences et attributions vérifiées, secrets exclus de Git, migrations et imports non destructifs. Ne déploie pas, ne crée pas de service payant et ne modifie aucun compte externe sans autorisation explicite.

Si une décision est bloquée par une information réellement manquante, pose une question précise et continue le travail indépendant. Ne marque jamais un sprint terminé sans preuve correspondant à ses critères. Ne t'arrête pas après avoir produit un nouveau plan : implémente le prochain sprint terminable dans le dépôt.
```
