package ma.marocbalade.api;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import ma.marocbalade.domain.ReportStatus;
import ma.marocbalade.persistence.SafetyReportRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("postgres")
@CrossOrigin(origins = "http://localhost:4200", allowedHeaders = {"Content-Type", "X-Moderation-Key"})
public class ModerationController {

    private final SafetyReportRepository reportRepository;
    private final String moderationKey;

    public ModerationController(
            SafetyReportRepository reportRepository,
            @Value("${moderation.api-key:}") String moderationKey) {
        this.reportRepository = reportRepository;
        this.moderationKey = moderationKey;
    }

    @GetMapping("/api/admin/reports")
    public List<PendingSafetyReport> pendingReports(
            @RequestHeader(name = "X-Moderation-Key", required = false) String suppliedKey,
            @RequestParam(defaultValue = "PENDING_REVIEW") ReportStatus status) {
        authorize(suppliedKey);
        if (status != ReportStatus.PENDING_REVIEW) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only pending reports are available for review");
        }
        return reportRepository.findPending();
    }

    @PatchMapping("/api/admin/reports/{id}")
    public ResponseEntity<Map<String, String>> moderate(
            @RequestHeader(name = "X-Moderation-Key", required = false) String suppliedKey,
            @PathVariable UUID id,
            @RequestParam ReportStatus status) {
        authorize(suppliedKey);
        if (status != ReportStatus.PUBLISHED && status != ReportStatus.REJECTED && status != ReportStatus.EXPIRED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "status must be PUBLISHED, REJECTED or EXPIRED");
        }
        if (reportRepository.findStatus(id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found");
        }
        if (!reportRepository.moderate(id, status)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending reports can be moderated");
        }
        return ResponseEntity.ok(Map.of("id", id.toString(), "status", status.name()));
    }

    private void authorize(String suppliedKey) {
        if (moderationKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Moderation is not configured");
        }
        if (suppliedKey == null || !MessageDigest.isEqual(
                suppliedKey.getBytes(StandardCharsets.UTF_8), moderationKey.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid moderation key");
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidModeration(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
    }
}
