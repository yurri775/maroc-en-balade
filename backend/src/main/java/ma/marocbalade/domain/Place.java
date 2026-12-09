package ma.marocbalade.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/** A named place displayed on the map. */
public final class Place {
    private final UUID id;
    private final String name;
    private final PlaceCategory category;
    private final GeoPoint location;
    private final String wikidataId;
    private final String source;
    private final Instant updatedAt;

    public Place(
            UUID id,
            String name,
            PlaceCategory category,
            GeoPoint location,
            String wikidataId,
            String source,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id is required");
        this.name = requireText(name, "name is required");
        this.category = Objects.requireNonNull(category, "category is required");
        this.location = Objects.requireNonNull(location, "location is required");
        this.wikidataId = normalizeWikidataId(wikidataId);
        this.source = requireText(source, "source is required");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt is required");
    }

    public static Place create(String name, PlaceCategory category, GeoPoint location, String source) {
        return new Place(UUID.randomUUID(), name, category, location, null, source, Instant.now());
    }

    private static String normalizeWikidataId(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (!normalized.matches("Q[0-9]+")) {
            throw new IllegalArgumentException("wikidataId must be a Wikidata item id such as Q123");
        }
        return normalized;
    }

    private static String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value.trim();
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public PlaceCategory getCategory() { return category; }
    public GeoPoint getLocation() { return location; }
    public String getWikidataId() { return wikidataId; }
    public String getSource() { return source; }
    public Instant getUpdatedAt() { return updatedAt; }
}
