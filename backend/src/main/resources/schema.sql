CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS places (
    id UUID PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    category VARCHAR(40) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    geom geometry(Point, 4326),
    wikidata_id VARCHAR(32),
    wikimedia_commons VARCHAR(255),
    wikimedia_commons_category VARCHAR(255),
    source VARCHAR(180) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT places_category_valid CHECK (category IN (
        'PARK', 'GARDEN', 'BEACH', 'TOURIST_ATTRACTION', 'MUSEUM', 'VIEWPOINT',
        'NATURE_RESERVE', 'GALLERY', 'ACCOMMODATION', 'OTHER'
    ))
);

ALTER TABLE places ADD COLUMN IF NOT EXISTS geom geometry(Point, 4326);
ALTER TABLE places ADD COLUMN IF NOT EXISTS wikidata_id VARCHAR(32);
ALTER TABLE places ADD COLUMN IF NOT EXISTS wikimedia_commons VARCHAR(255);
ALTER TABLE places ADD COLUMN IF NOT EXISTS wikimedia_commons_category VARCHAR(255);
ALTER TABLE places DROP CONSTRAINT IF EXISTS places_category_valid;
ALTER TABLE places ADD CONSTRAINT places_category_valid CHECK (category IN (
    'PARK', 'GARDEN', 'BEACH', 'TOURIST_ATTRACTION', 'MUSEUM', 'VIEWPOINT',
    'NATURE_RESERVE', 'GALLERY', 'ACCOMMODATION', 'OTHER'
));
UPDATE places SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326) WHERE geom IS NULL;
ALTER TABLE places ALTER COLUMN geom SET NOT NULL;
CREATE INDEX IF NOT EXISTS places_geom_gist ON places USING GIST (geom);
CREATE INDEX IF NOT EXISTS places_geography_gist ON places USING GIST ((geom::geography));
CREATE INDEX IF NOT EXISTS places_wikidata_idx ON places (wikidata_id) WHERE wikidata_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS places_name_trgm_idx ON places USING GIN (name gin_trgm_ops);
CREATE UNIQUE INDEX IF NOT EXISTS places_osm_source_unique ON places (source) WHERE source LIKE 'OpenStreetMap/%';

CREATE TABLE IF NOT EXISTS safety_reports (
    id UUID PRIMARY KEY,
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    category VARCHAR(30) NOT NULL CHECK (category IN ('THEFT', 'SCAM', 'HARASSMENT', 'OTHER')),
    description VARCHAR(500) NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 500),
    happened_at TIMESTAMPTZ NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (status IN ('PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'EXPIRED'))
);
CREATE INDEX IF NOT EXISTS safety_reports_place_date_idx ON safety_reports (place_id, happened_at DESC);
CREATE INDEX IF NOT EXISTS safety_reports_pending_idx ON safety_reports (submitted_at) WHERE status = 'PENDING_REVIEW';
CREATE INDEX IF NOT EXISTS safety_reports_published_date_idx ON safety_reports (happened_at DESC) WHERE status = 'PUBLISHED';
