package ma.marocbalade.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import java.time.Duration;

/** A dated user report, kept separate from the place's mapped category. */
public final class SafetyReport {
    private final UUID id;
    private final UUID placeId;
    private final ReportCategory category;
    private final String description;
    private final Instant happenedAt;
    private final Instant submittedAt;
    private final ReportStatus status;

    public SafetyReport(
            UUID id,
            UUID placeId,
            ReportCategory category,
            String description,
            Instant happenedAt,
            Instant submittedAt,
            ReportStatus status) {
        this.id = Objects.requireNonNull(id, "id is required");
        this.placeId = Objects.requireNonNull(placeId, "placeId is required");
        this.category = Objects.requireNonNull(category, "category is required");
        this.description = requireText(description);
        this.happenedAt = Objects.requireNonNull(happenedAt, "happenedAt is required");
        this.submittedAt = Objects.requireNonNull(submittedAt, "submittedAt is required");
        this.status = Objects.requireNonNull(status, "status is required");
    }

    public static SafetyReport submit(UUID placeId, ReportCategory category, String description, Instant happenedAt) {
        Instant now = Instant.now();
        if (happenedAt == null || happenedAt.isAfter(now) || happenedAt.isBefore(now.minus(Duration.ofDays(30)))) {
            throw new IllegalArgumentException("happenedAt must be within the last 30 days");
        }
        return new SafetyReport(
                UUID.randomUUID(),
                placeId,
                category,
                description,
                happenedAt,
                now,
                ReportStatus.PENDING_REVIEW);
    }

    private static String requireText(String value) {
        if (value == null || value.isBlank() || value.trim().length() > 500) {
            throw new IllegalArgumentException("description must contain between 1 and 500 characters");
        }
        return value.trim();
    }

    public UUID getId() { return id; }
    public UUID getPlaceId() { return placeId; }
    public ReportCategory getCategory() { return category; }
    public String getDescription() { return description; }
    public Instant getHappenedAt() { return happenedAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public ReportStatus getStatus() { return status; }
}
