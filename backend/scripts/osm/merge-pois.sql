INSERT INTO places (id, name, category, latitude, longitude, geom, wikidata_id, source, updated_at)
SELECT md5(osm_type || '/' || osm_id)::uuid,
       left(name, 180), category, ST_Y(geom), ST_X(geom), geom, wikidata_id,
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
              updated_at = EXCLUDED.updated_at;
