BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM osm_poi_stage LIMIT 1) THEN
        RAISE EXCEPTION 'OSM staging table is empty; refusing to modify imported places';
    END IF;
END
$$;

DELETE FROM places AS existing
WHERE existing.source LIKE 'OpenStreetMap/%'
  AND NOT EXISTS (
      SELECT 1
      FROM osm_poi_stage AS staged
      WHERE existing.source = 'OpenStreetMap/' || staged.osm_type || '/' || staged.osm_id
  );

INSERT INTO places (id, name, category, latitude, longitude, geom, wikidata_id, wikimedia_commons, wikimedia_commons_category, source, updated_at)
SELECT md5(osm_type || '/' || osm_id)::uuid,
       left(name, 180), category, ST_Y(geom), ST_X(geom), geom, wikidata_id, wikimedia_commons, wikimedia_commons_category,
       'OpenStreetMap/' || osm_type || '/' || osm_id, now()
FROM osm_poi_stage
WHERE name <> '' AND category IN (
    'PARK', 'GARDEN', 'BEACH', 'TOURIST_ATTRACTION', 'MUSEUM', 'VIEWPOINT',
    'NATURE_RESERVE', 'GALLERY', 'ACCOMMODATION', 'OTHER'
)
ON CONFLICT (source) WHERE source LIKE 'OpenStreetMap/%'
DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category,
              latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
              geom = EXCLUDED.geom, wikidata_id = EXCLUDED.wikidata_id,
              wikimedia_commons = EXCLUDED.wikimedia_commons,
              wikimedia_commons_category = EXCLUDED.wikimedia_commons_category,
              updated_at = EXCLUDED.updated_at;

COMMIT;
