package com.skilldevelopment.notification;

import com.skilldevelopment.position.PositionService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationOutbox {
    public enum Kind {
        SUBMITTED("MANAGER", "Có đề xuất kỹ năng cần đánh giá"),
        MANAGER_APPROVED("HR", "Có đề xuất kỹ năng cần xác nhận"),
        MANAGER_REVIEWED("EMPLOYEE", "Quản lý đã đánh giá đề xuất kỹ năng"),
        REJECTED("EMPLOYEE", "Đề xuất kỹ năng đã bị từ chối"),
        CONFIRMED("EMPLOYEE", "HR đã xác nhận kỹ năng"),
        EVIDENCE_REQUESTED("EMPLOYEE", "Cần bổ sung minh chứng"),
        RESUBMITTED_MANAGER("MANAGER", "Nhân viên đã bổ sung minh chứng"),
        RESUBMITTED_HR("HR", "Nhân viên đã bổ sung minh chứng"),
        CYCLE_REMINDER("EMPLOYEE", "Sắp đến hạn đánh giá năng lực"),
        POSITION_MATCH("EMPLOYEE", "Có vị trí nội bộ phù hợp với hồ sơ kỹ năng"),
        CYCLE_ASSIGNED("EMPLOYEE", "Bạn được đưa vào một chu kỳ đánh giá"),
        STAFF_PROPOSAL_CREATED("HR", "Có đề xuất nhân sự mới"),
        STAFF_PROPOSAL_RESULT("MANAGER", "Đề xuất nhân sự đã được cập nhật"),
        STAFF_SHORTLIST("MANAGER", "Ứng viên đề xuất đã vào danh sách cân nhắc"),
        STAFF_ASSIGN_CREATED("STAFF", "Có phân công nhân sự mới"),
        STAFF_ASSIGN_UPDATED("STAFF", "Phân công nhân sự đã thay đổi"),
        STAFF_ASSIGN_CANCELLED("STAFF", "Phân công nhân sự đã hủy"),
        STAFF_ASSIGN_COMPLETED("STAFF", "Phân công nhân sự đã hoàn thành"),
        ORG_MANAGER_RESPONSIBILITY("ACCOUNT", "Danh sách nhân viên bạn quản lý đã thay đổi"),
        ORG_MANAGER_CHANGED("ACCOUNT", "Quản lý trực tiếp của bạn đã thay đổi"),
        ORG_DEPARTMENT_CHANGED("ACCOUNT", "Phòng ban của bạn đã thay đổi"),
        SECURITY_SESSIONS_REVOKED("ACCOUNT", "Các phiên đăng nhập của bạn đã bị thu hồi"),
        TRAIN_ASSIGNED("EMPLOYEE", "Bạn được phân công đào tạo"),
        TRAIN_MANAGER_ASSIGNED("MANAGER", "Nhân viên được phân công đào tạo"),
        TRAIN_TASK_SUBMITTED("MANAGER", "Có nhiệm vụ đào tạo cần đánh giá"),
        TRAIN_HR_ACTIVITY("HR", "Nhân viên có cập nhật kết quả đào tạo"),
        TRAIN_TASK_ACCEPTED("EMPLOYEE", "Manager đã chấp nhận kết quả học tập"),
        TRAIN_TASK_RETURNED("EMPLOYEE", "Cần bổ sung kết quả đào tạo"),
        TRAIN_COMPLETION_REQUEST("MANAGER", "Có lượt đào tạo cần xác nhận hoàn thành"),
        TRAIN_COMPLETED("EMPLOYEE", "Manager đã xác nhận hoàn thành đào tạo"),
        TRAIN_HR_COMPLETED("HR", "Nhân viên đã hoàn thành đào tạo"),
        TRAIN_CANCELLED("STAFF", "Lượt đào tạo đã bị hủy"),
        TRAIN_HR_CANCELLED("HR", "Lượt đào tạo đã bị hủy");

        final String role;
        final String message;

        Kind(String role, String message) {
            this.role = role;
            this.message = message;
        }
    }

    private final JdbcClient db;

    private final String transport;

    public NotificationOutbox(JdbcClient db, @Value("${app.messaging.enabled:false}") boolean broker) {
        this.db = db;
        this.transport = broker ? "BROKER" : "LEGACY";
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queueManagerHandover(long employeeId, String occurrence) {
        // A normal read avoids locking requests while the assignment transaction holds account locks.
        var pending = db.sql("""
                SELECT id FROM skill_update_requests
                WHERE employee_id=:employee AND status='PENDING_MANAGER' ORDER BY id
                """).param("employee", employeeId).query(Long.class).list();
        for (long requestId : pending) {
            enqueue(Kind.SUBMITTED, requestId + "-" + occurrence, employeeId, requestId);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void accountEvent(Kind kind, long user, String occurrence) {
        if (!transport.equals("BROKER")) return;
        db.sql("""
                INSERT INTO notification_outbox(event_key,kind,recipient_id,employee_id,subject_id,transport)
                VALUES (CONCAT(:kind,':',:user,':',:occurrence),:kind,:user,:user,:user,'BROKER')
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("kind", kind.name()).param("user", user).param("occurrence", occurrence).update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queueCycleMembers(long cycle) {
        if (!transport.equals("BROKER")) return;
        db.sql("""
                INSERT INTO notification_outbox(event_key,kind,recipient_id,employee_id,subject_id,transport)
                SELECT CONCAT('CYCLE_ASSIGNED:',cycle_id,':',employee_id),'CYCLE_ASSIGNED',employee_id,employee_id,
                       cycle_id,'BROKER' FROM assessment_cycle_members WHERE cycle_id=:cycle
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("cycle", cycle).update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void workflow(Kind kind, String occurrence, long employee, long subject, Long onlyRecipient) {
        if (!transport.equals("BROKER")) return;
        db.sql("""
                INSERT INTO notification_outbox(event_key,kind,recipient_id,employee_id,subject_id,transport)
                SELECT CONCAT(:kind,':',:occurrence,':',u.id),:kind,u.id,:employee,:subject,'BROKER'
                FROM user_accounts u
                WHERE u.active AND (:recipient IS NULL OR u.id=:recipient)
                  AND ((u.role='HR' AND :role='HR') OR (u.role='EMPLOYEE' AND :role IN ('STAFF','EMPLOYEE') AND u.id=:employee)
                       OR (u.role='MANAGER' AND :role IN ('STAFF','MANAGER') AND EXISTS (
                          SELECT 1 FROM manager_employee_scope s WHERE s.manager_id=u.id AND s.employee_id=:employee)))
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("kind", kind.name()).param("role", kind.role).param("occurrence", occurrence)
                .param("employee", employee).param("subject", subject).param("recipient", onlyRecipient).update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void queuePositionMatches(Long position, Long employee) {
        db.sql("""
                INSERT INTO notification_outbox (event_key,kind,recipient_id,employee_id,subject_id,transport)
                SELECT CONCAT('POSITION_MATCH:',p.id,':',es.employee_id), 'POSITION_MATCH',
                       es.employee_id, es.employee_id, p.id,:transport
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
                .param("threshold", PositionService.RECOMMENDATION_THRESHOLD_PERCENT).param("transport", transport).update();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(Kind kind, String occurrence, long employeeId, long subjectId) {
        db.sql("""
                INSERT INTO notification_outbox (event_key, kind, recipient_id, employee_id, subject_id, transport)
                SELECT CONCAT(:kind, ':', :occurrence, ':', u.id), :kind, u.id, :employee, :subject,:transport
                FROM user_accounts u
                WHERE u.active AND u.role=:role
                  AND (:role <> 'EMPLOYEE' OR u.id=:employee)
                  AND (:role <> 'MANAGER' OR EXISTS (
                      SELECT 1 FROM manager_employee_scope a WHERE a.manager_id=u.id AND a.employee_id=:employee))
                ON DUPLICATE KEY UPDATE id=notification_outbox.id
                """).param("kind", kind.name()).param("occurrence", occurrence)
                .param("employee", employeeId).param("subject", subjectId).param("role", kind.role).param("transport", transport).update();
    }
}
