package com.skilldevelopment.notification;

import static com.skilldevelopment.assessment.AssessmentCycles.today;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import com.skilldevelopment.people.PersonSearch;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/work-center")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
class WorkCenterController {
    enum Area { STAFFING, SKILLS, EVIDENCE, ASSESSMENT, DEVELOPMENT, OPERATIONS, ONBOARDING, TRAINING }
    enum State { ACTION, FOLLOW_UP }
    record Filter(@Min(0) @Max(10000) Integer page, @Min(1) @Max(50) Integer size, Area area, State state, @Size(max=120) String q) {}
    record Work(long id, Area area, State state, String title, String detail, String path, LocalDateTime occurredAt) {}
    record Counts(long action, long followUp) {}
    record Page(List<Work> items, long total, int page, int size, Counts counts) {}
    record MessagingHealth(long pending, long publishFailures, long emailPending, long deliveryFailures,
                           long oldestPendingSeconds, boolean enabled) {}

    private static final String APPROVALS = """
            SELECT request.id,
                   CASE WHEN last_review.decision='RESUBMITTED' THEN 'EVIDENCE' ELSE 'SKILLS' END AS area,
                   'ACTION' AS state,
                   CASE WHEN last_review.decision='RESUBMITTED' THEN 'Xem lại minh chứng' ELSE 'Xét duyệt kỹ năng' END AS title,
                   CONCAT(e.full_name,' · ',s.name) AS detail,
                   CONCAT('/approvals?requestId=', request.id) AS path,
                   COALESCE(last_review.reviewed_at,request.submitted_at) AS occurred_at
            FROM skill_update_requests request
            JOIN user_accounts e ON e.id=request.employee_id AND e.active AND e.role='EMPLOYEE'
            JOIN skills s ON s.id=request.skill_id
            LEFT JOIN skill_request_reviews last_review ON last_review.id=(
                SELECT MAX(r.id) FROM skill_request_reviews r WHERE r.request_id=request.id)
            WHERE ((:role='HR' AND request.status='APPROVED_MANAGER')
                   OR (:role='MANAGER' AND request.status='PENDING_MANAGER' AND EXISTS (
                       SELECT 1 FROM manager_employee_scope ms WHERE ms.employee_id=e.id AND ms.manager_id=:actor)))
            """;
    private static final String PROPOSALS = """
            SELECT sp.id,'STAFFING',CASE WHEN :role='HR' THEN 'ACTION' ELSE 'FOLLOW_UP' END,
                   'Đề xuất nhân sự',CONCAT(e.full_name,' · ',p.name,' · ',r.name),
                   CONCAT(CASE WHEN :role='HR' THEN '/staffing/proposals' ELSE '/staffing/my-proposals' END,'?proposalId=',sp.id),
                   sp.proposed_at
            FROM staffing_proposals sp JOIN staffing_roles r ON r.id=sp.role_id
            JOIN staffing_projects p ON p.id=r.project_id AND p.published AND p.status IN ('OPEN','IN_PROGRESS')
            JOIN user_accounts e ON e.id=sp.employee_id
            JOIN manager_employee_scope ms ON ms.employee_id=sp.employee_id AND ms.manager_id=sp.manager_id
            WHERE sp.status IN ('PENDING','UNDER_REVIEW') AND r.recruiting
              AND (SELECT COUNT(*) FROM staffing_assignments a WHERE a.role_id=r.id AND a.status<>'CANCELLED')<r.seats
              AND (:role='HR' OR sp.manager_id=:actor)
            """;
    private static final String CYCLES = """
            SELECT c.id,'ASSESSMENT',CASE WHEN :role='MANAGER' THEN 'ACTION' ELSE 'FOLLOW_UP' END,
                   CASE WHEN :role='MANAGER' THEN 'Đánh giá nhân viên' ELSE 'Theo dõi chu kỳ đánh giá' END,
                   c.name,CONCAT('/assessment-cycles?cycleId=',c.id),c.created_at
            FROM assessment_cycles c
            WHERE :today BETWEEN c.starts_on AND c.ends_on
              AND EXISTS (SELECT 1 FROM assessment_cycle_members m
                           JOIN user_accounts e ON e.id=m.employee_id AND e.active AND e.role='EMPLOYEE'
                           WHERE m.cycle_id=c.id
                             AND NOT EXISTS (SELECT 1 FROM assessment_cycle_reviews r
                                             WHERE r.cycle_id=c.id AND r.employee_id=m.employee_id)
                             AND (:role='HR' OR EXISTS (SELECT 1 FROM manager_employee_scope ms
                                  WHERE ms.employee_id=m.employee_id AND ms.manager_id=:actor)))
            """;
    private static final String OPEN_ROLES = """
            SELECT r.id,'STAFFING','ACTION','Bổ sung nhân sự',CONCAT(p.name,' · ',r.name),
                   CONCAT('/staffing/projects/',p.id),CAST(r.starts_on AS DATETIME)
            FROM staffing_roles r JOIN staffing_projects p ON p.id=r.project_id
            WHERE p.status IN ('OPEN','IN_PROGRESS') AND r.recruiting AND r.ends_on>=:today
               AND (SELECT COUNT(*) FROM staffing_assignments a WHERE a.role_id=r.id AND a.status<>'CANCELLED')<r.seats
            """;
    private static final String LOCKED_ASSIGNMENTS = """
            SELECT a.id,'STAFFING','ACTION','Xem phân công của tài khoản đang khóa',
                   CONCAT(e.full_name,' · ',p.name,' · ',r.name),
                   CONCAT('/staffing/assignments?assignmentId=',a.id),a.assigned_at
            FROM staffing_assignments a JOIN user_accounts e ON e.id=a.employee_id
            JOIN staffing_roles r ON r.id=a.role_id
            JOIN staffing_projects p ON p.id=r.project_id
            WHERE a.status='ACTIVE' AND NOT e.active
            """;
    private static final String EMPLOYEE = """
            SELECT request.id,'EVIDENCE' AS area,'ACTION' AS state,
                   'Bổ sung minh chứng' AS title,s.name AS detail,
                   CONCAT('/my-skills?requestId=',request.id) AS path,
                   COALESCE((SELECT MAX(r.reviewed_at) FROM skill_request_reviews r WHERE r.request_id=request.id),
                            request.submitted_at) AS occurred_at
            FROM skill_update_requests request JOIN skills s ON s.id=request.skill_id
            WHERE request.employee_id=:actor AND request.status IN ('EVIDENCE_MANAGER','EVIDENCE_HR')
            UNION ALL
            SELECT a.id,'STAFFING','FOLLOW_UP','Theo dõi phân công',CONCAT(p.name,' · ',r.name),
                   CONCAT('/staffing/me?assignmentId=',a.id),a.assigned_at
            FROM staffing_assignments a JOIN staffing_roles r ON r.id=a.role_id
            JOIN staffing_projects p ON p.id=r.project_id
            WHERE a.employee_id=:actor AND a.status='ACTIVE' AND a.ends_on>=:today
            UNION ALL
            SELECT roadmap.id,'DEVELOPMENT','ACTION','Cập nhật tiến độ lộ trình',roadmap.position_name,
                   '/roadmap',MAX(step.updated_at)
            FROM career_roadmaps roadmap JOIN career_roadmap_steps step ON step.roadmap_id=roadmap.id
            JOIN employee_skills es ON es.employee_id=roadmap.employee_id AND es.skill_id=step.skill_id
            JOIN job_positions p ON p.id=roadmap.position_id AND p.active
            WHERE roadmap.employee_id=:actor AND step.progress<100 AND es.level>=step.target_level
            GROUP BY roadmap.id,roadmap.position_name
            """;
    private static final String TRAINING_TEAM = """
            SELECT t.id,'TRAINING',CASE WHEN :role='MANAGER' AND (t.status='PENDING_COMPLETION' OR EXISTS (
                   SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status='SUBMITTED'))
                   THEN 'ACTION' ELSE 'FOLLOW_UP' END,
                   CASE WHEN :role='MANAGER' AND t.status='PENDING_COMPLETION' THEN 'Xác nhận hoàn thành đào tạo'
                        WHEN :role='MANAGER' AND EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status='SUBMITTED')
                        THEN 'Đánh giá kết quả học tập' ELSE 'Theo dõi đào tạo' END,
                   CONCAT(e.full_name,' · ',(t.course_title COLLATE utf8mb4_unicode_ci)),CONCAT('/training?enrollmentId=',t.id),t.updated_at
            FROM training_enrollments t JOIN user_accounts e ON e.id=t.employee_id AND e.active AND e.role='EMPLOYEE'
            WHERE t.status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION')
              AND EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id)
              AND (:role='HR' OR EXISTS (SELECT 1 FROM manager_employee_scope ms
                    WHERE ms.employee_id=e.id AND ms.manager_id=:actor))
            """;
    private static final String TRAINING_EMPLOYEE = """
            SELECT t.id,'TRAINING',CASE WHEN t.status='PENDING_COMPLETION' OR (
                   EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status='SUBMITTED')
                   AND NOT EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status IN ('PENDING','RETURNED')))
                   THEN 'FOLLOW_UP' ELSE 'ACTION' END,
                   CASE WHEN t.status='PENDING_COMPLETION' THEN 'Chờ xác nhận đào tạo'
                        WHEN NOT EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status<>'ACCEPTED') THEN 'Gửi yêu cầu hoàn thành đào tạo'
                        WHEN EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id AND lt.status IN ('PENDING','RETURNED')) THEN 'Thực hiện nhiệm vụ học tập'
                        ELSE 'Chờ đánh giá kết quả học tập' END,
                   (t.course_title COLLATE utf8mb4_unicode_ci),CONCAT('/training?enrollmentId=',t.id),t.updated_at
            FROM training_enrollments t
            WHERE t.employee_id=:actor AND t.status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION')
              AND EXISTS (SELECT 1 FROM training_learning_tasks lt WHERE lt.enrollment_id=t.id)
            """;

    private static final String ADMIN = """
            SELECT 0 AS id,'OPERATIONS' AS area,'ACTION' AS state,
                   'Kiểm tra các lượt giao thông báo lỗi' AS title,
                   CONCAT(COUNT(*),' lượt cần đối soát') AS detail,
                   '/work-center' AS path,MAX(COALESCE(finished_at,created_at)) AS occurred_at
            FROM notification_channel_delivery WHERE state IN ('FAILED','UNKNOWN')
            HAVING COUNT(*)>0
            """;

    private static final String ONBOARDING = """
            SELECT e.id,'ONBOARDING','ACTION',e.full_name,
                   CONCAT(e.username,' · ', CASE WHEN e.department_id IS NULL AND s.manager_id IS NULL
                     THEN 'Chưa xếp phòng · Chưa có Manager hợp lệ' WHEN e.department_id IS NULL
                     THEN 'Chưa xếp phòng' ELSE 'Chưa có Manager hợp lệ' END),
                   CONCAT('/admin/manager-assignments?employeeId=',e.id),CAST(NULL AS DATETIME)
            FROM user_accounts e LEFT JOIN manager_employee_scope s ON s.employee_id=e.id
            WHERE e.active AND e.role='EMPLOYEE' AND (e.department_id IS NULL OR s.manager_id IS NULL)
            """ + " AND " + PersonSearch.PREDICATE;

    private final JdbcClient db;
    private final boolean broker;

    WorkCenterController(JdbcClient db, @Value("${app.messaging.enabled:false}") boolean broker) {
        this.db = db;
        this.broker = broker;
    }

    @GetMapping
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page page(@AuthenticationPrincipal Jwt token, @Valid @ModelAttribute Filter filter) {
        String role = token.getClaimAsString("role");
        long actor = db.sql("SELECT id FROM user_accounts WHERE username=:username AND active AND role=:role")
                .param("username", token.getSubject()).param("role", role).query(Long.class).single();
        String select = switch (role) {
            case "HR" -> join(APPROVALS, PROPOSALS, CYCLES, OPEN_ROLES, LOCKED_ASSIGNMENTS, TRAINING_TEAM);
            case "MANAGER" -> join(APPROVALS, PROPOSALS, CYCLES, TRAINING_TEAM);
            case "EMPLOYEE" -> join(EMPLOYEE, TRAINING_EMPLOYEE);
            case "ADMIN" -> join(ADMIN, ONBOARDING);
            default -> throw new IllegalArgumentException("Unsupported work-center role");
        };
        String from = "WITH work AS (" + select + ") ";
        String where = " WHERE (:area IS NULL OR area=:area) AND (:state IS NULL OR state=:state)";
        int page = filter.page() == null ? 0 : filter.page();
        int size = filter.size() == null ? 20 : filter.size();
        var items = filtered(from + "SELECT * FROM work" + where
                + " ORDER BY state,occurred_at DESC,area,id DESC LIMIT :size OFFSET :offset", role, actor, filter)
                .param("size", size).param("offset", (long) page * size).query(Work.class).list();
        long total = filtered(from + "SELECT COUNT(*) FROM work" + where, role, actor, filter).query(Long.class).single();
        Counts counts = query(from + """
                SELECT COALESCE(SUM(state='ACTION'),0) AS action,COALESCE(SUM(state='FOLLOW_UP'),0) AS follow_up
                FROM work
                """, role, actor, filter).query(Counts.class).single();
        return new Page(items, total, page, size, counts);
    }

    @GetMapping("/messaging")
    @PreAuthorize("hasRole('ADMIN')")
    public MessagingHealth health() {
        return db.sql("""
                SELECT COALESCE(SUM(state IN ('PENDING','PUBLISHING','PUBLISHED','PROCESSING')),0) AS pending,
                       COALESCE(SUM(state='FAILED' AND error_code IN (
                           'UNROUTABLE','BROKER_NACK','BROKER_UNAVAILABLE','PUBLISH_LEASE_EXPIRED','CONFIRM_TIMEOUT','PUBLISH_INTERRUPTED')),0)
                           AS publish_failures,
                       COALESCE(SUM(channel='EMAIL' AND state IN ('PENDING','PUBLISHING','PUBLISHED','PROCESSING')),0) AS email_pending,
                       COALESCE(SUM(state IN ('FAILED','UNKNOWN')),0) AS delivery_failures,
                       COALESCE(TIMESTAMPDIFF(SECOND,MIN(CASE WHEN state IN ('PENDING','PUBLISHING','PUBLISHED','PROCESSING')
                                                               THEN created_at END),CURRENT_TIMESTAMP(6)),0) AS oldest_pending_seconds,
                       :broker AS enabled
                FROM notification_channel_delivery
                """).param("broker", broker).query(MessagingHealth.class).single();
    }

    private JdbcClient.StatementSpec filtered(String sql, String role, long actor, Filter filter) {
        return query(sql, role, actor, filter).param("area", filter.area() == null ? null : filter.area().name())
                .param("state", filter.state() == null ? null : filter.state().name());
    }

    private JdbcClient.StatementSpec query(String sql, String role, long actor, Filter filter) {
        var query = db.sql(sql);
        if ("ADMIN".equals(role)) query.param("person", PersonSearch.pattern(filter.q()));
        else query.param("actor", actor).param("today", today());
        if ("HR".equals(role) || "MANAGER".equals(role)) query.param("role", role);
        return query;
    }

    private static String join(String... sources) { return String.join(" UNION ALL ", sources); }
}
