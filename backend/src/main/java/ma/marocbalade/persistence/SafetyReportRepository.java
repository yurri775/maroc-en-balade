package ma.marocbalade.persistence;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import ma.marocbalade.api.PublishedSafetyReport;
import ma.marocbalade.api.PendingSafetyReport;
import ma.marocbalade.domain.ReportCategory;
import ma.marocbalade.domain.ReportStatus;
import ma.marocbalade.domain.SafetyReport;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("postgres")
public class SafetyReportRepository {

    private final JdbcTemplate jdbcTemplate;

    public SafetyReportRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public SafetyReport save(SafetyReport report) {
        jdbcTemplate.update("""
                INSERT INTO safety_reports (id, place_id, category, description, happened_at, submitted_at, status)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, report.getId(), report.getPlaceId(), report.getCategory().name(), report.getDescription(),
                Timestamp.from(report.getHappenedAt()), Timestamp.from(report.getSubmittedAt()), report.getStatus().name());
        return report;
    }

    public List<PublishedSafetyReport> findPublishedNearby(double latitude, double longitude, double radiusMeters) {
        expireOutdatedPublishedReports();
        return jdbcTemplate.query("""
                SELECT r.id, r.place_id, p.name AS place_name, r.category, r.happened_at,
                       p.latitude, p.longitude
                FROM safety_reports r
                JOIN places p ON p.id = r.place_id
                WHERE r.status = 'PUBLISHED'
                  AND r.happened_at >= now() - interval '30 days'
                  AND ST_DWithin(p.geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)
                ORDER BY r.happened_at DESC
                LIMIT 200
                """, (row, rowNumber) -> new PublishedSafetyReport(
                row.getObject("id", UUID.class), row.getObject("place_id", UUID.class),
                row.getString("place_name"), ReportCategory.valueOf(row.getString("category")),
                row.getObject("happened_at", Timestamp.class).toInstant(),
                row.getDouble("latitude"), row.getDouble("longitude")), longitude, latitude, radiusMeters);
    }

    private void expireOutdatedPublishedReports() {
        jdbcTemplate.update("""
                UPDATE safety_reports SET status = 'EXPIRED'
                WHERE status = 'PUBLISHED' AND happened_at < now() - interval '30 days'
                """);
    }

    public List<PendingSafetyReport> findPending() {
        return jdbcTemplate.query("""
                SELECT r.id, r.place_id, p.name AS place_name, r.category, r.description,
                       r.happened_at, r.submitted_at, p.latitude, p.longitude
                FROM safety_reports r JOIN places p ON p.id = r.place_id
                WHERE r.status = 'PENDING_REVIEW' ORDER BY r.submitted_at
                LIMIT 500
                """, (row, rowNumber) -> new PendingSafetyReport(
                row.getObject("id", UUID.class), row.getObject("place_id", UUID.class),
                row.getString("place_name"), ReportCategory.valueOf(row.getString("category")),
                row.getString("description"), row.getObject("happened_at", Timestamp.class).toInstant(),
                row.getObject("submitted_at", Timestamp.class).toInstant(),
                row.getDouble("latitude"), row.getDouble("longitude")));
    }

    public Optional<ReportStatus> findStatus(UUID id) {
        List<ReportStatus> statuses = jdbcTemplate.query("SELECT status FROM safety_reports WHERE id = ?",
                (row, rowNumber) -> ReportStatus.valueOf(row.getString("status")), id);
        return statuses.stream().findFirst();
    }

    public boolean moderate(UUID id, ReportStatus status) {
        return jdbcTemplate.update("""
                UPDATE safety_reports SET status = ?
                WHERE id = ? AND status = 'PENDING_REVIEW'
                """, status.name(), id) == 1;
    }

}
