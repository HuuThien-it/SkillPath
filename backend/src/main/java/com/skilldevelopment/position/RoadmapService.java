package com.skilldevelopment.position;

import com.skilldevelopment.auth.UserAccountRepository;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RoadmapService {
    public record Target(long id, long positionId, String positionName, LocalDateTime createdAt) { }
    public record Step(long id, long skillId, String skill, int baselineLevel, int targetLevel, int progress,
                       long version, String status, String action) { }
    public record Change(long stepId, int previousProgress, int progress, LocalDateTime changedAt) { }
    public record Roadmap(Target target, List<Step> steps, int progress, List<Change> history) { }

    private static final RowMapper<Target> TARGET = (row, index) -> new Target(row.getLong("id"),
            row.getLong("position_id"), row.getString("position_name"),
            row.getObject("created_at", LocalDateTime.class));
    private final JdbcTemplate jdbc;
    private final PositionService positions;
    private final UserAccountRepository users;

    public RoadmapService(JdbcTemplate jdbc, PositionService positions, UserAccountRepository users) {
        this.jdbc = jdbc;
        this.positions = positions;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<Target> list(String username) {
        return jdbc.query("""
                SELECT r.* FROM career_roadmaps r JOIN user_accounts e ON e.id = r.employee_id
                WHERE e.username = ? ORDER BY r.created_at DESC, r.id DESC
                """, TARGET, username);
    }

    @Transactional
    public Roadmap create(String username, long positionId) {
        long employee = users.findOneByUsernameIgnoreCase(username).orElseThrow(RoadmapService::notFound).getId();
        var existing = jdbc.query("SELECT * FROM career_roadmaps WHERE employee_id = ? AND position_id = ?",
                TARGET, employee, positionId);
        if (!existing.isEmpty()) return detail(existing.getFirst());

        var analysis = positions.analyze(positionId, username);
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement(
                    "INSERT INTO career_roadmaps(employee_id, position_id, position_name) VALUES (?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, employee);
            statement.setLong(2, positionId);
            statement.setString(3, analysis.position().name());
            return statement;
        }, key);
        long roadmapId = Objects.requireNonNull(key.getKey()).longValue();
        for (var gap : analysis.skills()) {
            if (gap.gap() > 0) {
                jdbc.update("""
                        INSERT INTO career_roadmap_steps(roadmap_id, skill_id, skill_name, baseline_level, target_level)
                        VALUES (?, ?, ?, ?, ?)
                        """, roadmapId, gap.skillId(), gap.name(), gap.confirmedLevel(), gap.requiredLevel());
            }
        }
        return get(roadmapId, username, "EMPLOYEE");
    }

    @Transactional(readOnly = true)
    public Roadmap get(long id, String username, String role) {
        return detail(visibleTarget(id, username, role));
    }

    @Transactional(readOnly = true)
    public List<Target> forEmployee(long employeeId, String username, String role) {
        return jdbc.query("""
                SELECT r.* FROM career_roadmaps r
                WHERE r.employee_id = ? AND (? = 'HR' OR EXISTS (
                    SELECT 1 FROM employee_manager_assignments a JOIN user_accounts m ON m.id = a.manager_id
                    WHERE a.employee_id = r.employee_id AND m.username = ?
                )) ORDER BY r.created_at DESC, r.id DESC
                """, TARGET, employeeId, role, username);
    }

    @Transactional
    public Roadmap change(long id, long stepId, String username, int progress, long expectedVersion) {
        Target target = visibleTarget(id, username, "EMPLOYEE");
        var previous = jdbc.query("""
                SELECT progress, version FROM career_roadmap_steps
                WHERE id = ? AND roadmap_id = ? FOR UPDATE
                """, (row, index) -> new Progress(row.getInt(1), row.getLong(2)), stepId, id)
                .stream().findFirst().orElseThrow(RoadmapService::notFound);
        if (previous.version() != expectedVersion) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tiến độ đã thay đổi. Hãy tải lại lộ trình.");
        }
        if (previous.progress() != progress) {
            jdbc.update("""
                    UPDATE career_roadmap_steps SET progress = ?, version = version + 1,
                    updated_at = CURRENT_TIMESTAMP(6) WHERE id = ? AND roadmap_id = ?
                    """, progress, stepId, id);
            jdbc.update("""
                    INSERT INTO career_roadmap_history(step_id, actor_id, previous_progress, progress)
                    SELECT ?, employee_id, ?, ? FROM career_roadmaps WHERE id = ?
                    """, stepId, previous.progress(), progress, id);
        }
        return detail(target);
    }

    private Target visibleTarget(long id, String username, String role) {
        return jdbc.query("""
                SELECT r.* FROM career_roadmaps r JOIN user_accounts e ON e.id = r.employee_id
                WHERE r.id = ? AND (? = 'HR' OR (? = 'EMPLOYEE' AND e.username = ?)
                    OR (? = 'MANAGER' AND EXISTS (
                        SELECT 1 FROM employee_manager_assignments a JOIN user_accounts m ON m.id = a.manager_id
                        WHERE a.employee_id = r.employee_id AND m.username = ?
                    )))
                """, TARGET, id, role, role, username, role, username)
                .stream().findFirst().orElseThrow(RoadmapService::notFound);
    }

    private Roadmap detail(Target target) {
        List<Step> steps = jdbc.query("""
                SELECT * FROM career_roadmap_steps WHERE roadmap_id = ? ORDER BY target_level - baseline_level DESC, id
                """, (row, index) -> {
            int progress = row.getInt("progress");
            int level = row.getInt("target_level");
            String skill = row.getString("skill_name");
            return new Step(row.getLong("id"), row.getLong("skill_id"), skill, row.getInt("baseline_level"),
                    level, progress, row.getLong("version"), status(progress),
                    "Luyện tập " + skill + " theo mục tiêu cấp " + level + ", chuẩn bị minh chứng và gửi đánh giá.");
        }, target.id());
        List<Change> history = jdbc.query("""
                SELECT h.step_id, h.previous_progress, h.progress, h.changed_at FROM career_roadmap_history h
                JOIN career_roadmap_steps s ON s.id = h.step_id WHERE s.roadmap_id = ? ORDER BY h.id DESC
                """, (row, index) -> new Change(row.getLong(1), row.getInt(2), row.getInt(3),
                row.getObject(4, LocalDateTime.class)), target.id());
        return new Roadmap(target, steps, overall(steps), history);
    }

    static int overall(List<Step> steps) {
        return (int) Math.round(steps.stream().mapToInt(Step::progress).average().orElse(100));
    }

    static String status(int progress) {
        return progress == 100 ? "COMPLETED" : progress == 0 ? "NOT_STARTED" : "IN_PROGRESS";
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lộ trình hoặc bước phát triển");
    }

    private record Progress(int progress, long version) { }
}
