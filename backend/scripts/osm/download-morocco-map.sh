#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/../../.." && pwd)"
PUBLIC_DIR="$REPO_ROOT/frontend/app/public"
MAP_DIR="$PUBLIC_DIR/maps"
ASSET_DIR="$PUBLIC_DIR/map-assets"

command -v curl >/dev/null || { echo "Installe curl puis relance ce script." >&2; exit 1; }
command -v git >/dev/null || { echo "Installe git puis relance ce script." >&2; exit 1; }
command -v docker >/dev/null || { echo "Installe Docker puis relance ce script." >&2; exit 1; }
command -v node >/dev/null || { echo "Installe Node.js puis relance ce script." >&2; exit 1; }

mkdir -p "$MAP_DIR" "$ASSET_DIR"

echo "Recherche du dernier extrait Protomaps disponible..."
if ! METADATA="$(curl --retry 3 --retry-all-errors --connect-timeout 15 --max-time 90 \
  --fail --location --silent --show-error https://build-metadata.protomaps.dev/builds.json)"; then
  echo "Impossible de télécharger le catalogue JSON Protomaps. Vérifie la connexion puis relance la préparation." >&2
  exit 1
fi

if ! BUILD="$(printf '%s' "$METADATA" | node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).at(-1).key')"; then
  echo "Impossible de lire la dernière clé du catalogue Protomaps." >&2
  exit 1
fi
if [[ ! "$BUILD" =~ ^[0-9]{8}\.pmtiles$ ]]; then
  echo "La clé de build reçue depuis Protomaps n'est pas une archive PMTiles reconnue : $BUILD" >&2
  exit 1
fi
echo "Archive sélectionnée : $BUILD"

if [[ ! -s "$MAP_DIR/morocco.pmtiles" ]]; then
  echo "Extraction de la carte du Maroc (zoom 0 à 14). Le téléchargement peut être volumineux."
  docker run --pull=missing --rm -v "$MAP_DIR:/data" protomaps/go-pmtiles:latest \
    extract "https://build.protomaps.com/$BUILD" /data/morocco.pmtiles \
    --bbox=-17.5,20.3,-1.0,35.9 --maxzoom=14
fi

echo "Préparation des polices et icônes de la carte..."
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT
git clone --depth 1 https://github.com/protomaps/basemaps-assets.git "$TEMP_DIR/basemaps-assets"
mkdir -p "$ASSET_DIR/fonts" "$ASSET_DIR/sprites/v4"
cp -R "$TEMP_DIR/basemaps-assets/fonts/." "$ASSET_DIR/fonts/"
cp -R "$TEMP_DIR/basemaps-assets/sprites/v4/." "$ASSET_DIR/sprites/v4/"

docker run --rm -v "$MAP_DIR:/data:ro" protomaps/go-pmtiles:latest show /data/morocco.pmtiles >/dev/null
[[ -s "$MAP_DIR/morocco.pmtiles" ]] || { echo "L'archive du Maroc est absente ou vide." >&2; exit 1; }
echo "Carte hors ligne prête: $MAP_DIR/morocco.pmtiles"
echo "Relance ensuite le serveur de développement ou reconstruis l'image Docker frontend."
