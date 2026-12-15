package com.skilldevelopment.notification;

import static com.skilldevelopment.assessment.AssessmentCycles.today;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/notifications")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE')")
class NotificationCenterController {
    private static final String SOURCE = """
            FROM in_app_notifications i JOIN notification_outbox n ON n.id=i.notification_id
            JOIN user_accounts u ON u.id=i.recipient_id AND u.id=n.recipient_id
            WHERE u.username=:username AND u.active AND u.role=:role AND
            """ + NotificationRecipients.eligibility();

    private final JdbcClient db;

    NotificationCenterController(JdbcClient db) { this.db = db; }

    record Filter(@Min(0) @Max(10000) Integer page, @Min(1) @Max(50) Integer size,
                  Boolean unread, NotificationOutbox.Kind kind) {}
    record Item(long id, String eventKey, NotificationOutbox.Kind kind, String title, String body,
                long resourceId, String resourceType, String path, LocalDateTime createdAt, LocalDateTime readAt) {}
    record Page(List<Item> items, long total, int page, int size) {}
    record Unread(long count) {}

    @GetMapping
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page list(@AuthenticationPrincipal Jwt token, @Valid @ModelAttribute Filter filter) {
        int page = filter.page() == null ? 0 : filter.page();
        int size = filter.size() == null ? 20 : filter.size();
        String where = SOURCE + " AND (:kind IS NULL OR n.kind=:kind) AND (NOT :unread OR i.read_at IS NULL)";
        String kind = filter.kind() == null ? null : filter.kind().name();
        var items = query(token, "SELECT i.id,n.event_key,n.kind,n.subject_id,i.created_at,i.read_at " + where
                + " ORDER BY i.id DESC LIMIT :size OFFSET :offset").param("kind", kind).param("unread", Boolean.TRUE.equals(filter.unread()))
                .param("size", size).param("offset", (long) page * size).query((row, index) -> {
                    var type = NotificationOutbox.Kind.valueOf(row.getString("kind"));
                    long subject = row.getLong("subject_id");
                    String role = token.getClaimAsString("role");
                    return new Item(row.getLong("id"), row.getString("event_key"), type, type.message,
                            "Mở SkillPath để xem thông tin trong phạm vi của bạn.", subject, resource(type),
                            route(type, role, subject), row.getObject("created_at", LocalDateTime.class),
                            row.getObject("read_at", LocalDateTime.class));
                }).list();
        long total = query(token, "SELECT COUNT(*) " + where).param("kind", kind).param("unread", Boolean.TRUE.equals(filter.unread()))
                .query(Long.class).single();
        return new Page(items, total, page, size);
    }

    @GetMapping("/unread-count")
    public Unread count(@AuthenticationPrincipal Jwt token) {
        return new Unread(query(token, "SELECT COUNT(*) " + SOURCE + " AND i.read_at IS NULL").query(Long.class).single());
    }

    @PutMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void read(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id) {
        boolean visible = query(token, "SELECT EXISTS(SELECT 1 " + SOURCE + " AND i.id=:id)")
                .param("id", id).query(Boolean.class).single();
        if (!visible) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        update(token, " AND i.id=:id").param("id", id).update();
    }

    @PutMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll(@AuthenticationPrincipal Jwt token) {
        update(token, "").update();
    }

    private JdbcClient.StatementSpec update(Jwt token, String suffix) {
        String joined = SOURCE.replaceFirst("FROM in_app_notifications i", "UPDATE in_app_notifications i");
        return query(token, joined.replace("WHERE u.username", "SET i.read_at=CURRENT_TIMESTAMP(6) WHERE u.username")
                + " AND i.read_at IS NULL" + suffix);
    }

    private JdbcClient.StatementSpec query(Jwt token, String sql) {
        return db.sql(sql).param("username", token.getSubject()).param("role", token.getClaimAsString("role"))
                .param("day", today())
                .param("threshold", com.skilldevelopment.position.PositionService.RECOMMENDATION_THRESHOLD_PERCENT);
    }

    private static String resource(NotificationOutbox.Kind kind) {
        return switch (kind) {
            case STAFF_PROPOSAL_CREATED, STAFF_PROPOSAL_RESULT, STAFF_SHORTLIST -> "STAFFING_PROPOSAL";
            case STAFF_ASSIGN_CREATED, STAFF_ASSIGN_UPDATED, STAFF_ASSIGN_CANCELLED, STAFF_ASSIGN_COMPLETED -> "STAFFING_ASSIGNMENT";
            case CYCLE_ASSIGNED, CYCLE_REMINDER -> "ASSESSMENT_CYCLE";
            case TRAIN_ASSIGNED, TRAIN_MANAGER_ASSIGNED, TRAIN_TASK_SUBMITTED, TRAIN_HR_ACTIVITY, TRAIN_TASK_ACCEPTED, TRAIN_TASK_RETURNED, TRAIN_COMPLETION_REQUEST, TRAIN_COMPLETED, TRAIN_HR_COMPLETED, TRAIN_CANCELLED, TRAIN_HR_CANCELLED -> "TRAINING_ENROLLMENT";
            case POSITION_MATCH -> "POSITION";
            case ORG_MANAGER_RESPONSIBILITY -> "MANAGER_DIRECTORY";
            case ORG_MANAGER_CHANGED, ORG_DEPARTMENT_CHANGED, SECURITY_SESSIONS_REVOKED -> "ACCOUNT";
            default -> "SKILL_REQUEST";
        };
    }

    private static String route(NotificationOutbox.Kind kind, String role, long resourceId) {
        return switch (resource(kind)) {
            case "STAFFING_PROPOSAL" -> ("HR".equals(role) ? "/staffing/proposals" : "/staffing/my-proposals") + "?proposalId=" + resourceId;
            case "STAFFING_ASSIGNMENT" -> ("EMPLOYEE".equals(role) ? "/staffing/me" : "/staffing/assignments") + "?assignmentId=" + resourceId;
            case "ASSESSMENT_CYCLE" -> ("EMPLOYEE".equals(role) ? "/assessment-cycles/mine" : "/assessment-cycles")
                    + "?cycleId=" + resourceId;
            case "TRAINING_ENROLLMENT" -> "/training?enrollmentId=" + resourceId;
            case "POSITION" -> "/job-recommendations";
            case "ACCOUNT" -> "/profile";
            case "MANAGER_DIRECTORY" -> "/manager/employees";
            default -> ("EMPLOYEE".equals(role) ? "/my-skills" : "/approvals") + "?requestId=" + resourceId;
        };
    }
}
