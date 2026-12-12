package com.skilldevelopment.assessment;

import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.notification.NotificationOutbox;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AssessmentCycles {
    public record Create(@NotBlank @Size(max=120) String name, @NotNull LocalDate startsOn,
                         @NotNull LocalDate endsOn, @NotEmpty @Size(max=100) Set<@NotNull @Positive Long> departmentIds) { }
    public record ReviewInput(@NotNull @Positive Long skillId, @NotNull @Min(1) @Max(5) Integer level,
                              @Size(max=500) String comment) { }
    public record Cycle(long id, String name, LocalDate startsOn, LocalDate endsOn, String status,
                        long employees, long completed, LocalDateTime createdAt) { }
    public record Member(long employeeId, String name, boolean completed) { }
    public record Review(long skillId, String skill, String reviewer, int level, String comment, LocalDateTime reviewedAt) { }

    private static final String MEMBER_ACCESS = """
            (:manager IS NULL OR EXISTS (
                SELECT 1 FROM manager_employee_scope s JOIN user_accounts a ON a.id=s.manager_id
                WHERE s.employee_id=m.employee_id AND a.username=:manager))
            """;
    private static final String COMPLETED = """
            EXISTS (SELECT 1 FROM assessment_cycle_reviews r WHERE r.cycle_id=m.cycle_id AND r.employee_id=m.employee_id)
            """;
    private final JdbcClient db;
    private final UserAccountRepository users;
    private final NotificationOutbox notifications;

    public AssessmentCycles(JdbcClient db, UserAccountRepository users, NotificationOutbox notifications) {
        this.db = db;
        this.users = users;
        this.notifications = notifications;
    }

    @Transactional
    public long create(String actor, Create input) {
        if (input.endsOn().isBefore(input.startsOn())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngày kết thúc phải từ ngày bắt đầu trở đi.");
        }
        long activeDepartments = db.sql("SELECT COUNT(*) FROM departments WHERE active AND id IN (:ids)")
                .param("ids", input.departmentIds()).query(Long.class).single();
        if (activeDepartments != input.departmentIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Có phòng ban không hoạt động hoặc không tồn tại.");
        }
        var key = new GeneratedKeyHolder();
        try {
            db.sql("""
                    INSERT INTO assessment_cycles (name,starts_on,ends_on,created_by,created_at)
                    SELECT :name,:start,:end,id,UTC_TIMESTAMP(6) FROM user_accounts WHERE username=:actor AND active AND role='HR'
                    """).param("name", input.name().strip()).param("start", input.startsOn()).param("end", input.endsOn())
                    .param("actor", actor).update(key);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đã có chu kỳ cùng tên và thời gian.");
        }
        if (key.getKey() == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        long id = key.getKey().longValue();
        db.sql("""
                INSERT INTO assessment_cycle_departments (cycle_id,department_id)
                SELECT :id,id FROM departments WHERE id IN (:ids)
                """).param("id", id).param("ids", input.departmentIds()).update();
        int members = db.sql("""
                INSERT INTO assessment_cycle_members (cycle_id,employee_id)
                SELECT :id,id FROM user_accounts WHERE active AND role='EMPLOYEE' AND department_id IN (:ids)
                """).param("id", id).param("ids", input.departmentIds()).update();
        if (members == 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phạm vi chưa có nhân viên đang hoạt động.");
        notifications.queueCycleMembers(id);
        return id;
    }

    public record MyCycle(long id, String name, LocalDate startsOn, LocalDate endsOn, boolean completed) {}

    public List<MyCycle> mine(String username, Long cycleId) {
        return db.sql("""
                SELECT c.id,c.name,c.starts_on,c.ends_on,EXISTS (
                    SELECT 1 FROM assessment_cycle_reviews r WHERE r.cycle_id=c.id AND r.employee_id=m.employee_id
                ) AS completed
                FROM assessment_cycle_members m JOIN assessment_cycles c ON c.id=m.cycle_id
                JOIN user_accounts e ON e.id=m.employee_id AND e.active AND e.role='EMPLOYEE'
                WHERE e.username=:username AND (:cycleId IS NULL OR c.id=:cycleId)
                ORDER BY c.starts_on DESC,c.id DESC LIMIT 50
                """).param("username", username).param("cycleId", cycleId).query(MyCycle.class).list();
    }

    public List<Cycle> list(String manager, Long cycleId, int page, int size) {
        return db.sql("""
                SELECT c.id,c.name,c.starts_on,c.ends_on,c.created_at,
                       CASE WHEN :today<c.starts_on THEN 'UPCOMING' WHEN :today>c.ends_on THEN 'CLOSED' ELSE 'OPEN' END AS status,
                       COUNT(m.employee_id) AS employees, COALESCE(SUM(CASE WHEN
                """ + COMPLETED + """
                       THEN 1 ELSE 0 END),0) AS completed
                FROM assessment_cycles c LEFT JOIN assessment_cycle_members m ON m.cycle_id=c.id AND
                """ + MEMBER_ACCESS + """
                WHERE (:cycleId IS NULL OR c.id=:cycleId)
                GROUP BY c.id
                HAVING :manager IS NULL OR COUNT(m.employee_id)>0
                ORDER BY c.starts_on DESC,c.id DESC LIMIT :size OFFSET :offset
                """).param("manager", manager).param("cycleId", cycleId).param("today", today()).param("size", size)
                .param("offset", (long) page * size)
                .query((r, i) -> new Cycle(r.getLong("id"), r.getString("name"), r.getObject("starts_on", LocalDate.class),
                        r.getObject("ends_on", LocalDate.class), r.getString("status"), r.getLong("employees"),
                        r.getLong("completed"), r.getObject("created_at", LocalDateTime.class))).list();
    }

    public List<Member> members(String manager, long cycleId, boolean incomplete, int page, int size) {
        return db.sql("""
                SELECT e.id,e.full_name,
                """ + COMPLETED + """
                 AS completed FROM assessment_cycle_members m JOIN user_accounts e ON e.id=m.employee_id
                WHERE m.cycle_id=:id AND
                """ + MEMBER_ACCESS + " AND (NOT :incomplete OR NOT (" + COMPLETED + "))"
                + " ORDER BY e.full_name,e.id LIMIT :size OFFSET :offset")
                .param("manager", manager).param("id", cycleId).param("incomplete", incomplete)
                .param("size", size).param("offset", (long) page * size)
                .query((r, i) -> new Member(r.getLong("id"), r.getString("full_name"), r.getBoolean("completed"))).list();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<Review> history(String manager, long cycleId, long employeeId) {
        membership(manager, cycleId, employeeId);
        return db.sql("""
                SELECT r.skill_id,s.name,u.full_name,r.evaluated_level,r.review_comment,r.reviewed_at
                FROM assessment_cycle_reviews r JOIN skills s ON s.id=r.skill_id JOIN user_accounts u ON u.id=r.reviewer_id
                WHERE r.cycle_id=:cycle AND r.employee_id=:employee ORDER BY r.reviewed_at DESC,r.skill_id
                """).param("cycle", cycleId).param("employee", employeeId)
                .query((r, i) -> new Review(r.getLong("skill_id"), r.getString("name"), r.getString("full_name"),
                        r.getInt("evaluated_level"), r.getString("review_comment"),
                        r.getObject("reviewed_at", LocalDateTime.class))).list();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void assess(String manager, long cycleId, long employeeId, ReviewInput input) {
        var actor = users.findByUsernameIgnoreCase(manager).orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        java.util.stream.LongStream.of(actor.getId(), employeeId).distinct().sorted().forEach(users::findLockedById);
        membership(manager, cycleId, employeeId);
        try {
            int inserted = db.sql("""
                    INSERT INTO assessment_cycle_reviews (cycle_id,employee_id,skill_id,reviewer_id,evaluated_level,review_comment,reviewed_at)
                    SELECT c.id,:employee,s.id,:reviewer,:level,:comment,UTC_TIMESTAMP(6)
                    FROM assessment_cycles c JOIN skills s ON s.id=:skill AND s.active
                    WHERE c.id=:cycle AND :today BETWEEN c.starts_on AND c.ends_on
                    """).param("employee", employeeId).param("reviewer", actor.getId())
                    .param("level", input.level()).param("comment", input.comment() == null ? null : input.comment().strip())
                    .param("skill", input.skillId()).param("cycle", cycleId).param("today", today()).update();
            if (inserted == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Chu kỳ chưa mở hoặc kỹ năng ngừng hoạt động.");
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Kỹ năng này đã được đánh giá trong chu kỳ.");
        }
    }

    @Transactional
    public void queueReminders() {
        var day = today();
        record Due(long cycle, long employee) { }
        var due = db.sql("""
                SELECT m.cycle_id,m.employee_id
                FROM assessment_cycle_members m JOIN assessment_cycles c ON c.id=m.cycle_id
                JOIN user_accounts u ON u.id=m.employee_id AND u.active AND u.role='EMPLOYEE'
                WHERE :today BETWEEN c.starts_on AND c.ends_on AND c.ends_on <= :through
                  AND NOT (
                """ + COMPLETED + """
                )
                  AND NOT EXISTS (SELECT 1 FROM notification_outbox n
                      WHERE n.event_key=CONCAT('CYCLE_REMINDER:',m.cycle_id,'-',m.employee_id,':',m.employee_id))
                ORDER BY c.ends_on,m.cycle_id,m.employee_id LIMIT 100
                """).param("today", day).param("through", day.plusDays(7))
                .query((r, i) -> new Due(r.getLong("cycle_id"), r.getLong("employee_id"))).list();
        for (Due item : due) {
            notifications.enqueue(NotificationOutbox.Kind.CYCLE_REMINDER, item.cycle() + "-" + item.employee(),
                    item.employee(), item.cycle());
        }
    }

    private void membership(String manager, long cycleId, long employeeId) {
        boolean allowed = db.sql("SELECT EXISTS (SELECT 1 FROM assessment_cycle_members m"
                + " WHERE m.cycle_id=:id AND m.employee_id=:employee AND " + MEMBER_ACCESS + ")")
                .param("manager", manager).param("id", cycleId).param("employee", employeeId).query(Boolean.class).single();
        if (!allowed) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    public static LocalDate today() { return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")); }
}
