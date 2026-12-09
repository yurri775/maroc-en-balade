package ma.marocbalade.api;

import ma.marocbalade.domain.GeoPoint;
import ma.marocbalade.domain.Place;
import ma.marocbalade.domain.PlaceCategory;

public record CreatePlaceRequest(
        String name,
        PlaceCategory category,
        Double latitude,
        Double longitude,
        String source) {

    public Place toDomain() {
        if (latitude == null || longitude == null) {
            throw new IllegalArgumentException("latitude and longitude are required");
        }
        if (name == null || name.isBlank() || name.length() > 180) {
            throw new IllegalArgumentException("name must contain between 1 and 180 characters");
        }
        if (source == null || source.isBlank() || source.length() > 180) {
            throw new IllegalArgumentException("source must contain between 1 and 180 characters");
        }
        if (category == null) {
            throw new IllegalArgumentException("category is required");
        }
        return Place.create(name, category, new GeoPoint(latitude, longitude), source);
    }
}
