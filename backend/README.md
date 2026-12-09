# Backend — API Spring Boot

Ce dossier contient les modèles Java, une API Spring Boot et une couche de lecture PostgreSQL activée avec le profil `postgres`. Consulte `docs/POSTGRES.md` pour démarrer la base locale.

Les coordonnées et les catégories décrivent des lieux. Le statut d'un signalement reste séparé et démarre en `PENDING_REVIEW` ; aucun statut de modération ne rend un lieu automatiquement sûr.

## Prérequis Kali

Le projet utilise JDK 21 et Maven. Pour installer les outils dans Kali sous WSL si nécessaire :

```bash
sudo apt update
sudo apt install -y openjdk-21-jdk maven
```

Puis vérifie :

```bash
java -version
javac -version
mvn -version
```

JDK 21 est compatible avec la version actuelle de Spring Boot ciblée pour le projet, qui nécessite Java 17 au minimum. [Prérequis Spring Boot](https://docs.spring.io/spring-boot/system-requirements.html)

## Compiler et démarrer l'API

Depuis la racine du dépôt :

```bash
cd backend
mvn compile
mvn spring-boot:run
```

L'API démarre sur `http://localhost:8080`. Vérifie son état avec :

```bash
curl http://localhost:8080/api/health
```

La réponse attendue est un petit JSON avec `status: ok`.
