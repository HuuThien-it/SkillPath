package com.skilldevelopment.notification;

import static com.skilldevelopment.assessment.AssessmentCycles.today;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
class NotificationDelivery {
    record Job(long id, NotificationOutbox.Kind kind, long subject, int attempt) { }

    private final JdbcClient db;

    NotificationDelivery(JdbcClient db) {
        this.db = db;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Job claim() {
        var job = db.sql("""
                SELECT id, kind, subject_id, attempts FROM notification_outbox
                WHERE transport='LEGACY' AND status='PENDING' AND available_at <= CURRENT_TIMESTAMP(6)
                ORDER BY available_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
                """).query((rs, row) -> new Job(rs.getLong("id"),
                NotificationOutbox.Kind.valueOf(rs.getString("kind")), rs.getLong("subject_id"),
                rs.getInt("attempts") + 1)).optional().orElse(null);
        if (job != null) {
            db.sql("""
                    UPDATE notification_outbox SET status='PROCESSING', attempts=:attempt,
                        lease_until=TIMESTAMPADD(MINUTE, 2, CURRENT_TIMESTAMP(6)) WHERE id=:id
                    """).param("id", job.id()).param("attempt", job.attempt()).update();
        }
        return job;
    }

    String address(Job job) {
        return db.sql("""
                SELECT TRIM(p.email) FROM notification_outbox n
                JOIN user_accounts u ON u.id=n.recipient_id AND u.active AND u.role=:role
                JOIN user_profiles p ON p.user_id=u.id
                WHERE n.id=:id AND n.attempts=:attempt AND n.status='PROCESSING'
                  AND n.lease_until > CURRENT_TIMESTAMP(6) AND NULLIF(TRIM(p.email), '') IS NOT NULL
                  AND LEFT(LOWER(u.username),7)<>'spdemo_'
                  AND NOT EXISTS (SELECT 1 FROM user_profiles other WHERE other.user_id<>p.user_id
                      AND LOWER(TRIM(other.email))=LOWER(TRIM(p.email)))
                  AND (n.kind <> 'CYCLE_REMINDER' OR EXISTS (
                      SELECT 1 FROM assessment_cycles c
                      WHERE c.id=n.subject_id AND :cycleDay BETWEEN c.starts_on AND c.ends_on
                        AND NOT EXISTS (
                            SELECT 1 FROM assessment_cycle_reviews r
                            WHERE r.cycle_id=c.id AND r.employee_id=n.employee_id)))
                  AND (n.kind <> 'POSITION_MATCH' OR EXISTS (SELECT 1
                      FROM job_positions p2 JOIN position_skill_requirements r ON r.position_id=p2.id
                      LEFT JOIN employee_skills es ON es.employee_id=n.employee_id AND es.skill_id=r.skill_id
                      WHERE p2.id=n.subject_id AND p2.active GROUP BY p2.id
                      HAVING 100 * SUM(CASE WHEN es.level>=r.required_level THEN 1 ELSE 0 END)>=:threshold * COUNT(*)))
                  AND
                """ + NotificationRecipients.actionableSkillRequest() + """
                  AND (:role <> 'MANAGER' OR EXISTS (
                      SELECT 1 FROM manager_employee_scope a WHERE a.manager_id=u.id AND a.employee_id=n.employee_id))
                """).param("role", job.kind().role).param("id", job.id()).param("attempt", job.attempt())
                .param("cycleDay", today())
                .param("threshold", com.skilldevelopment.position.PositionService.RECOMMENDATION_THRESHOLD_PERCENT)
                .query(String.class).optional().orElse(null);
    }

    @Transactional
    public void finish(Job job, String status, String error, int delaySeconds) {
        finish(job, status, error, delaySeconds, false);
    }

    private void finish(Job job, String status, String error, int delaySeconds, boolean expired) {
        int rows = db.sql("""
                UPDATE notification_outbox SET status=:status, lease_until=NULL,
                    available_at=TIMESTAMPADD(SECOND, :delay, CURRENT_TIMESTAMP(6)),
                    processed_at=CASE WHEN :status='PENDING' THEN NULL ELSE CURRENT_TIMESTAMP(6) END
                WHERE id=:id AND status='PROCESSING' AND attempts=:attempt
                  AND ((:expired AND lease_until<=CURRENT_TIMESTAMP(6))
                       OR (NOT :expired AND lease_until>CURRENT_TIMESTAMP(6)))
                """).param("status", status).param("delay", delaySeconds).param("expired", expired)
                .param("id", job.id()).param("attempt", job.attempt()).update();
        if (rows == 1 && error != null) recordError(job, error);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void expireLeases() {
        List<Job> expired = db.sql("""
                SELECT id, attempts FROM notification_outbox
                WHERE transport='LEGACY' AND status='PROCESSING' AND lease_until <= CURRENT_TIMESTAMP(6)
                ORDER BY lease_until LIMIT 50 FOR UPDATE SKIP LOCKED
                """).query((rs, row) -> new Job(rs.getLong("id"), null, 0, rs.getInt("attempts"))).list();
        for (Job job : expired) finish(job, "UNKNOWN", "LEASE_EXPIRED", 0, true);
    }

    private void recordError(Job job, String error) {
        db.sql("""
                INSERT INTO notification_delivery_errors (notification_id, attempt, error_code)
                VALUES (:id, :attempt, :error)
                """).param("id", job.id()).param("attempt", job.attempt()).param("error", error).update();
    }
}
