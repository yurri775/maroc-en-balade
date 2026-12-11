#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="${OSM_DATA_DIR:-$HOME/osm-data}"
PBF="$DATA_DIR/morocco-latest.osm.pbf"
PBF_URL="https://download.geofabrik.de/africa/morocco/morocco-latest.osm.pbf"

mkdir -p "$DATA_DIR"
if [[ ! -s "$PBF" ]]; then
  echo "Telechargement de l'extrait public OpenStreetMap du Maroc..."
  curl --fail --location --retry 3 --output "$PBF" "$PBF_URL"
fi

command -v osm2pgsql >/dev/null || { echo "Installe osm2pgsql et postgresql-18-postgis-3." >&2; exit 1; }
command -v psql >/dev/null || { echo "Installe le client PostgreSQL." >&2; exit 1; }

DB_NAME="${DB_NAME:-maroc_balade}"
DB_USER="${DB_USERNAME:-maroc_app}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
export PGPASSWORD="${DB_PASSWORD:-change-me}"

PG_ARGS=(--host "$DB_HOST" --port "$DB_PORT" --username "$DB_USER" --dbname "$DB_NAME")
psql "${PG_ARGS[@]}" -v ON_ERROR_STOP=1 -c 'DROP TABLE IF EXISTS osm_poi_stage'
osm2pgsql --create --slim --drop --output=flex --prefix=maroc_import --style "$SCRIPT_DIR/poi.lua" \
  --database "$DB_NAME" --username "$DB_USER" --host "$DB_HOST" --port "$DB_PORT" "$PBF"
psql "${PG_ARGS[@]}" -v ON_ERROR_STOP=1 -f "$SCRIPT_DIR/merge-pois.sql"

psql "${PG_ARGS[@]}" -c "SELECT category, count(*) FROM places WHERE source LIKE 'OpenStreetMap/%' GROUP BY category ORDER BY category"
