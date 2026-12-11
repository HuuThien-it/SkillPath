package com.skilldevelopment.notification;

import com.skilldevelopment.position.PositionService;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationOutbox {
    public enum Kind {
        SUBMITTED("MANAGER", "Có đề xuất kỹ năng cần đánh giá"),
        MANAGER_APPROVED("HR", "Có đề xuất kỹ năng cần xác nhận"),
        REJECTED("EMPLOYEE", "Đề xuất kỹ năng đã bị từ chối"),
        CONFIRMED("EMPLOYEE", "HR đã xác nhận kỹ năng"),
        EVIDENCE_REQUESTED("EMPLOYEE", "Cần bổ sung minh chứng"),
        RESUBMITTED_MANAGER("MANAGER", "Nhân viên đã bổ sung minh chứng"),
        RESUBMITTED_HR("HR", "Nhân viên đã bổ sung minh chứng"),
        CYCLE_REMINDER("EMPLOYEE", "Sắp đến hạn đánh giá năng lực"),
        POSITION_MATCH("EMPLOYEE", "Có vị trí nội bộ phù hợp với hồ sơ kỹ năng");

        final String role;
        final String message;

        Kind(String role, String message) {
            this.role = role;
            this.message = message;
        }
    }

    private final JdbcClient db;

    public NotificationOutbox(JdbcClient db) {
        this.db = db;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queuePositionMatches(Long position, Long employee) {
        db.sql("""
                INSERT INTO notification_outbox (event_key,kind,recipient_id,employee_id,subject_id)
                SELECT CONCAT('POSITION_MATCH:',p.id,':',es.employee_id), 'POSITION_MATCH',
                       es.employee_id, es.employee_id, p.id
                FROM employee_skills es JOIN user_accounts e ON e.id=es.employee_id AND e.active AND e.role='EMPLOYEE'
                JOIN position_skill_requirements r ON r.skill_id=es.skill_id AND es.level>=r.required_level
                JOIN job_positions p ON p.id=r.position_id AND p.active
                WHERE (:position IS NULL OR r.position_id=:position)
                  AND (:employee IS NULL OR es.employee_id=:employee)
                GROUP BY p.id,es.employee_id
                HAVING 100 * COUNT(*) >= :threshold * (
                    SELECT COUNT(*) FROM position_skill_requirements requirements WHERE requirements.position_id=p.id)
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("position", position).param("employee", employee)
                .param("threshold", PositionService.RECOMMENDATION_THRESHOLD_PERCENT).update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(Kind kind, String occurrence, long employeeId, long subjectId) {
        db.sql("""
                INSERT INTO notification_outbox (event_key, kind, recipient_id, employee_id, subject_id)
                SELECT CONCAT(:kind, ':', :occurrence, ':', u.id), :kind, u.id, :employee, :subject
                FROM user_accounts u
                WHERE u.active AND u.role=:role
                  AND (:role <> 'EMPLOYEE' OR u.id=:employee)
                  AND (:role <> 'MANAGER' OR EXISTS (
                      SELECT 1 FROM manager_employee_scope a WHERE a.manager_id=u.id AND a.employee_id=:employee))
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("kind", kind.name()).param("occurrence", occurrence)
                .param("employee", employeeId).param("subject", subjectId).param("role", kind.role).update();
    }
}
