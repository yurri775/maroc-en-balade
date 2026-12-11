-- Extract named visitor places and green spaces from the Morocco OSM PBF.
-- OSM data is descriptive; none of these categories are safety ratings.
local pois = osm2pgsql.define_table({
    name = 'osm_poi_stage',
    ids = { type = 'any', type_column = 'osm_type', id_column = 'osm_id' },
    columns = {
        { column = 'name', type = 'text', not_null = true },
        { column = 'category', type = 'text', not_null = true },
        { column = 'wikidata_id', type = 'text' },
        { column = 'wikimedia_commons', type = 'text' },
        { column = 'wikimedia_commons_category', type = 'text' },
        { column = 'geom', type = 'point', projection = 4326, not_null = true },
    },
})

local function classify(tags)
    if tags.leisure == 'park' then return 'PARK' end
    if tags.leisure == 'garden' then return 'GARDEN' end
    if tags.leisure == 'nature_reserve' or tags.boundary == 'protected_area' then return 'NATURE_RESERVE' end
    if tags.natural == 'beach' or tags.leisure == 'beach_resort' then return 'BEACH' end
    if tags.tourism == 'museum' then return 'MUSEUM' end
    if tags.tourism == 'gallery' then return 'GALLERY' end
    if tags.tourism == 'attraction' or tags.historic or tags.heritage then return 'TOURIST_ATTRACTION' end
    if tags.tourism == 'viewpoint' then return 'VIEWPOINT' end
    if tags.tourism == 'hotel' or tags.tourism == 'guest_house' or tags.tourism == 'hostel'
        or tags.tourism == 'motel' or tags.tourism == 'camp_site' or tags.tourism == 'chalet' then
        return 'ACCOMMODATION'
    end
    return nil
end

local function add(object, geometry)
    local name = object.tags['name:fr'] or object.tags.name or object.tags['name:ar']
    local category = classify(object.tags)
    if not name or name == '' or not category or not geometry or geometry:is_null() then return end
    local wikidata_id = object.tags.wikidata
    if wikidata_id and not wikidata_id:match('^Q%d+$') then wikidata_id = nil end
    local commons_file = object.tags.wikimedia_commons
    local commons_category = object.tags.wikimedia_commons_category
    if commons_file and commons_file:match('^[Cc]ategory:') then
        commons_category = commons_category or commons_file:gsub('^[Cc]ategory:', '')
        commons_file = nil
    end
    if commons_file and commons_file:match('^[Ff]ile:') then commons_file = commons_file:gsub('^[Ff]ile:', '') end
    pois:insert({ name = name, category = category, wikidata_id = wikidata_id, wikimedia_commons = commons_file, wikimedia_commons_category = commons_category, geom = geometry })
end

local function is_relevant(object)
    local tags = object.tags
    local name = tags['name:fr'] or tags.name or tags['name:ar']
    return name ~= nil and name ~= '' and classify(tags) ~= nil
end

function osm2pgsql.process_node(object)
    if not is_relevant(object) then return end
    add(object, object:as_point())
end

function osm2pgsql.process_way(object)
    if not is_relevant(object) then return end
    -- This table stores point geometries. Only closed ways can represent an
    -- area here; open ways are not POIs with a representative point.
    if object.is_closed then add(object, object:as_polygon():centroid()) end
end

function osm2pgsql.process_relation(object)
    if object.tags.type ~= 'multipolygon' and object.tags.type ~= 'boundary' then return end
    if not is_relevant(object) then return end
    add(object, object:as_multipolygon():centroid())
end
