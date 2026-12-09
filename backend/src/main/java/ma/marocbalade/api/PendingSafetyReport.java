package ma.marocbalade.api;

import java.time.Instant;
import java.util.UUID;
import ma.marocbalade.domain.ReportCategory;

public record PendingSafetyReport(
        UUID id,
        UUID placeId,
        String placeName,
        ReportCategory category,
        String description,
        Instant happenedAt,
        Instant submittedAt,
        double latitude,
        double longitude) {}
