# PostgreSQL local

Le backend dispose d'un profil `postgres` facultatif. Sans ce profil, l'API de démonstration continue à démarrer sans serveur PostgreSQL.

## Installer la base dans Kali sous WSL

```bash
sudo apt update
sudo apt install -y postgresql-18 postgresql-18-postgis-3 postgresql-contrib-18
sudo service postgresql start
sudo -u postgres psql
```

Dans `psql` :

```sql
CREATE USER maroc_app WITH PASSWORD 'change-me';
CREATE DATABASE maroc_balade OWNER maroc_app;
\q
```

Puis, en tant qu’administrateur PostgreSQL, crée les extensions requises dans la base :

```bash
sudo -u postgres psql -d maroc_balade -c 'CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pg_trgm;'
```

Le profil PostgreSQL active PostGIS et `pg_trgm` dans `schema.sql`. Avec Docker Compose, l’image définie dans `database/Dockerfile` installe `postgresql-contrib-17`, nécessaire à `pg_trgm`.

## Activer le stockage

Depuis `backend`, définir le profil et démarrer l'API :

```bash
SPRING_PROFILES_ACTIVE=postgres mvn spring-boot:run
```

Le schéma crée la table `places`. `GET http://localhost:8080/api/places` lit les lieux (table vide au départ). Les identifiants peuvent être surchargés par les variables `DB_URL`, `DB_USERNAME` et `DB_PASSWORD`.

## Recherche nationale de lieux

Après l’import des données, `GET /api/places/search?q=Bab%20Agnaou` recherche les lieux du Maroc par nom et similarité. La route est conçue pour lire les lieux importés; les écritures libres de lieux ne sont pas exposées par l’API publique.
