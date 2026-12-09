# PostgreSQL local

Le backend dispose d'un profil `postgres` facultatif. Sans ce profil, l'API de démonstration continue à démarrer sans serveur PostgreSQL.

## Installer la base dans Kali sous WSL

```bash
sudo apt update
sudo apt install -y postgresql
sudo service postgresql start
sudo -u postgres psql
```

Dans `psql` :

```sql
CREATE USER maroc_app WITH PASSWORD 'change-me';
CREATE DATABASE maroc_balade OWNER maroc_app;
\q
```

## Activer le stockage

Depuis `backend`, définir le profil et démarrer l'API :

```bash
SPRING_PROFILES_ACTIVE=postgres mvn spring-boot:run
```

Le schéma crée la table `places`. `GET http://localhost:8080/api/places` lit les lieux (table vide au départ). Les identifiants peuvent être surchargés par les variables `DB_URL`, `DB_USERNAME` et `DB_PASSWORD`.

## Ajouter un lieu depuis l'API

```bash
curl -X POST http://localhost:8080/api/places \
  -H 'Content-Type: application/json' \
  -d '{"name":"Bab Agnaou","category":"TOURIST_ATTRACTION","latitude":31.6173906,"longitude":-7.9906405,"source":"OpenStreetMap"}'
```

La réponse a le statut HTTP `201 Created`. Le lieu apparaît ensuite dans `GET /api/places`. Les lieux de démonstration déjà enregistrés autour de Marrakech proviennent d'OpenStreetMap et portent leur source dans le champ `source`.