package ma.marocbalade.persistence;

import java.sql.Timestamp;
import java.util.List;
import java.util.UUID;
import java.util.Objects;
import ma.marocbalade.domain.GeoPoint;
import ma.marocbalade.domain.Place;
import ma.marocbalade.domain.PlaceCategory;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("postgres")
public class PlaceRepository {

    private final JdbcTemplate jdbcTemplate;

    public PlaceRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Place> findAll() {
        return jdbcTemplate.query("""
                SELECT id, name, category, latitude, longitude, wikidata_id, source, updated_at
                FROM places
                ORDER BY name
                """, (result, rowNumber) -> new Place(
                result.getObject("id", UUID.class),
                result.getString("name"),
                PlaceCategory.valueOf(result.getString("category")),
                new GeoPoint(result.getDouble("latitude"), result.getDouble("longitude")),
                result.getString("wikidata_id"),
                result.getString("source"),
                result.getObject("updated_at", Timestamp.class).toInstant()));
    }

    public List<Place> findNearby(double latitude, double longitude, double radiusMeters) {
        return jdbcTemplate.query("""
                SELECT id, name, category, latitude, longitude, wikidata_id, source, updated_at
                FROM places
                WHERE ST_DWithin(
                    geom::geography,
                    ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                    ?
                )
                ORDER BY ST_Distance(
                    geom::geography,
                    ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
                ), name
                LIMIT 500
                """, (result, rowNumber) -> new Place(
                result.getObject("id", UUID.class),
                result.getString("name"),
                PlaceCategory.valueOf(result.getString("category")),
                new GeoPoint(result.getDouble("latitude"), result.getDouble("longitude")),
                result.getString("wikidata_id"),
                result.getString("source"),
                Objects.requireNonNull(result.getObject("updated_at", Timestamp.class)).toInstant()),
                longitude, latitude, radiusMeters, longitude, latitude);
    }

    public Place save(Place place) {
        jdbcTemplate.update("""
                INSERT INTO places (id, name, category, latitude, longitude, geom, wikidata_id, source, updated_at)
                VALUES (?, ?, ?, ?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326), ?, ?, ?)
                """,
                place.getId(),
                place.getName(),
                place.getCategory().name(),
                place.getLocation().getLatitude(),
                place.getLocation().getLongitude(),
                place.getLocation().getLongitude(),
                place.getLocation().getLatitude(),
                place.getWikidataId(),
                place.getSource(),
                Timestamp.from(place.getUpdatedAt()));
        return place;
    }

    public boolean exists(UUID id) {
        Boolean exists = jdbcTemplate.queryForObject("SELECT EXISTS (SELECT 1 FROM places WHERE id = ?)", Boolean.class, id);
        return Boolean.TRUE.equals(exists);
    }
}
