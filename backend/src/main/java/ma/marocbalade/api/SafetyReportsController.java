package ma.marocbalade.api;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import ma.marocbalade.domain.SafetyReport;
import ma.marocbalade.persistence.PlaceRepository;
import ma.marocbalade.persistence.SafetyReportRepository;

@RestController
@Profile("postgres")
@CrossOrigin(origins = "http://localhost:4200")
public class SafetyReportsController {

    private final SafetyReportRepository reportRepository;
    private final PlaceRepository placeRepository;

    public SafetyReportsController(SafetyReportRepository reportRepository, PlaceRepository placeRepository) {
        this.reportRepository = reportRepository;
        this.placeRepository = placeRepository;
    }

    @PostMapping("/api/reports")
    public ResponseEntity<Map<String, Object>> submit(@RequestBody CreateSafetyReportRequest request) {
        SafetyReport report = request.toDomain();
        if (!placeRepository.exists(report.getPlaceId())) {
            throw new IllegalArgumentException("placeId does not refer to a known place");
        }
        reportRepository.save(report);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", report.getId(), "status", report.getStatus(),
                "message", "Signalement transmis pour verification avant publication."));
    }

    @GetMapping("/api/reports")
    public List<PublishedSafetyReport> nearbyPublished(
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(defaultValue = "8000") double radius) {
        if (lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius <= 0 || radius > 100_000) {
            throw new IllegalArgumentException("lat/lon must be valid and radius must be between 1 and 100000 meters");
        }
        return reportRepository.findPublishedNearby(lat, lon, radius);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidReport(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
    }
}
