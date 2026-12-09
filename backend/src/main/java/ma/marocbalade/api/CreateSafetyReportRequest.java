package ma.marocbalade.api;

import java.time.Instant;
import java.util.UUID;
import ma.marocbalade.domain.SafetyReport;
import ma.marocbalade.domain.ReportCategory;

public record CreateSafetyReportRequest(UUID placeId, String category, String description, Instant happenedAt) {
    public SafetyReport toDomain() {
        if (placeId == null) throw new IllegalArgumentException("placeId is required");
        if (category == null || category.isBlank()) throw new IllegalArgumentException("category is required");
        ReportCategory parsedCategory;
        try {
            parsedCategory = ReportCategory.valueOf(category);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("category must be THEFT, SCAM, HARASSMENT or OTHER", exception);
        }
        return SafetyReport.submit(placeId, parsedCategory, description, happenedAt);
    }
}
