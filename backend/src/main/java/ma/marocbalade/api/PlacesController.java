package ma.marocbalade.api;

import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.ExceptionHandler;
import ma.marocbalade.domain.Place;
import ma.marocbalade.persistence.PlaceRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@Profile("postgres")
@CrossOrigin(origins = "http://localhost:4200")
public class PlacesController {

    private final PlaceRepository placeRepository;

    public PlacesController(PlaceRepository placeRepository) {
        this.placeRepository = placeRepository;
    }

    @GetMapping("/api/places")
    public List<Place> getPlaces(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lon,
            @RequestParam(defaultValue = "8000") double radius) {
        if ((lat == null) != (lon == null)) {
            throw new IllegalArgumentException("lat and lon must be supplied together");
        }
        if (lat != null && lon != null) {
            if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius <= 0 || radius > 100_000) {
                throw new IllegalArgumentException("lat/lon must be valid and radius must be between 1 and 100000 meters");
            }
            return placeRepository.findNearby(lat, lon, radius);
        }
        return placeRepository.findAll();
    }

    @GetMapping("/api/places/search")
    public List<Place> searchByName(@RequestParam String q, @RequestParam(defaultValue = "40") int limit) {
        String query = q == null ? "" : q.trim().replaceAll("\\s+", " ");
        if (query.length() < 2 || query.length() > 100) {
            throw new IllegalArgumentException("q must contain between 2 and 100 characters");
        }
        if (limit < 1 || limit > 100) {
            throw new IllegalArgumentException("limit must be between 1 and 100");
        }
        return placeRepository.searchByName(query, limit);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidPlace(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
    }
}
