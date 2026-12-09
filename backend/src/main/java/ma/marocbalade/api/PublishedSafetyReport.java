package ma.marocbalade.api;

import java.time.Instant;
import java.util.UUID;
import ma.marocbalade.domain.ReportCategory;

/** Public reports intentionally omit the submitted narrative and submitter identity. */
public record PublishedSafetyReport(
        UUID id,
        UUID placeId,
        String placeName,
        ReportCategory category,
        Instant happenedAt,
        double latitude,
        double longitude) {}
