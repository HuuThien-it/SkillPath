package com.skilldevelopment.dashboard;

import com.skilldevelopment.people.PersonSearch;

import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/manager")
@PreAuthorize("hasRole('MANAGER')")
@Transactional(readOnly = true)
public class ManagerReportsController {
    public record Employee(long id, String name, Long departmentId, String department, Long positionId,
                           String position, long confirmed, long pendingManager, long pendingHr, long evidenceRequested, long approved,
                           long rejected, long missing, long roadmaps, long completed, Integer progress) { }
    public record Summary(long employees, long active, long confirmed, long pendingManager, long pendingHr,
                          long evidenceRequested, long approved, long rejected, long missing, long roadmaps, long completed, Integer progress) { }
    public record Group(Long id, String name, Summary metrics) { }
    public record Report(Summary summary, List<Group> departments, List<Group> positions, List<Employee> employees) { }
    public record Course(long id, String title, String resourceUrl) { }
    public record Need(long positionId, String position, long skillId, String skill, int requiredLevel,
                       long employees, List<Course> courses) { }
    private record TrainingNeed(long positionId, String position, long skillId, String skill, int requiredLevel,
                                long employees) { }

    private static final String SCOPE = """
            WITH people AS (
                SELECT e.id, e.full_name AS name, d.id AS department_id, d.name AS department,
                       p.id AS position_id, p.name AS position
                FROM manager_employee_scope scope
                JOIN user_accounts m ON m.id=scope.manager_id
                JOIN user_accounts e ON e.id=scope.employee_id
                LEFT JOIN departments d ON d.id=e.department_id
                LEFT JOIN employee_current_positions cp ON cp.employee_id=e.id
                LEFT JOIN job_positions p ON p.id=cp.position_id
                WHERE m.username=:manager AND
            """ + PersonSearch.PREDICATE + """
                  AND (:positionId IS NULL OR p.id=:positionId OR EXISTS (
                      SELECT 1 FROM career_roadmaps r WHERE r.employee_id=e.id AND r.position_id=:positionId
                  ))
            ), targets AS (
                SELECT id,position_id FROM people WHERE position_id IS NOT NULL
                UNION DISTINCT
                SELECT e.id,r.position_id FROM people e JOIN career_roadmaps r ON r.employee_id=e.id
            ), gaps AS (
                SELECT t.id, t.position_id, req.skill_id, req.required_level
                FROM targets t JOIN job_positions p ON p.id=t.position_id AND p.active
                JOIN position_skill_requirements req ON req.position_id=t.position_id
                LEFT JOIN employee_skills es ON es.employee_id=t.id AND es.skill_id=req.skill_id
                WHERE (:positionId IS NULL OR t.position_id=:positionId)
                  AND req.required_level>COALESCE(es.level,0)
            )
            """;

    private static final String METRICS = """
            , confirmed AS (
                SELECT e.id, COUNT(*) AS total
                FROM people e JOIN employee_skills es ON es.employee_id=e.id GROUP BY e.id
            ), proposals AS (
                SELECT e.id, SUM(r.status='PENDING_MANAGER') AS pending_manager,
                       SUM(r.status='APPROVED_MANAGER') AS pending_hr,
                       SUM(r.status IN ('EVIDENCE_MANAGER','EVIDENCE_HR')) AS evidence_requested,
                       SUM(r.status='CONFIRMED_HR') AS approved, SUM(r.status='REJECTED') AS rejected
                FROM people e JOIN skill_update_requests r ON r.employee_id=e.id GROUP BY e.id
            ), progress_by_roadmap AS (
                SELECT r.employee_id AS id, COALESCE(AVG(s.progress),100) AS completion
                FROM people e JOIN career_roadmaps r ON r.employee_id=e.id
                LEFT JOIN career_roadmap_steps s ON s.roadmap_id=r.id
                WHERE (:positionId IS NULL OR r.position_id=:positionId)
                GROUP BY r.id,r.employee_id
            ), progress AS (
                SELECT id, COUNT(*) AS roadmaps, SUM(completion=100) AS completed, AVG(completion) AS progress
                FROM progress_by_roadmap GROUP BY id
            ), missing AS (SELECT id,COUNT(*) AS total FROM gaps GROUP BY id)
            , stats AS (
            SELECT e.*, COALESCE(c.total,0) AS confirmed, COALESCE(a.pending_manager,0) AS pending_manager,
                   COALESCE(a.pending_hr,0) AS pending_hr, COALESCE(a.evidence_requested,0) AS evidence_requested,
                   COALESCE(a.approved,0) AS approved,
                   COALESCE(a.rejected,0) AS rejected, COALESCE(g.total,0) AS missing,
                   COALESCE(p.roadmaps,0) AS roadmaps, COALESCE(p.completed,0) AS completed, p.progress
            FROM people e LEFT JOIN confirmed c ON c.id=e.id LEFT JOIN proposals a ON a.id=e.id
            LEFT JOIN missing g ON g.id=e.id LEFT JOIN progress p ON p.id=e.id
            )
            """;

    private final JdbcClient db;

    public ManagerReportsController(JdbcClient db) { this.db = db; }

    @GetMapping("/reports")
    public Report report(@AuthenticationPrincipal Jwt jwt,
                         @RequestParam(defaultValue = "") @Size(max=120) String q,
                         @RequestParam(required = false) @Positive Long positionId) {
        var employees = employeeMetrics(jwt, q, positionId);
        return new Report(aggregate(jwt, q, positionId), groups(jwt, q, positionId, "department"),
                groups(jwt, q, positionId, "position"), employees);
    }

    @GetMapping("/training-needs")
    public List<Need> training(@AuthenticationPrincipal Jwt jwt,
                               @RequestParam(defaultValue = "") @Size(max=120) String q,
                               @RequestParam(required = false) @Positive Long positionId) {
        var needs = bind(SCOPE + """
                SELECT p.id AS position_id,p.name AS position,s.id AS skill_id,s.name AS skill,
                       g.required_level,COUNT(*) AS employees
                FROM gaps g JOIN job_positions p ON p.id=g.position_id JOIN skills s ON s.id=g.skill_id
                GROUP BY p.id,p.name,s.id,s.name,g.required_level ORDER BY p.name,p.id,s.name,s.id
                """, jwt, q, positionId).query(TrainingNeed.class).list();
        var courses = bind(SCOPE + """
                SELECT DISTINCT c.id,c.title,c.resource_url,c.skill_id,c.target_level
                FROM skill_courses c JOIN gaps g ON g.skill_id=c.skill_id AND g.required_level=c.target_level
                WHERE c.active ORDER BY c.title,c.id
                """, jwt, q, positionId).query((row, i) -> new CourseMatch(row.getLong("skill_id"),
                        row.getInt("target_level"), new Course(row.getLong("id"), row.getString("title"),
                        row.getString("resource_url")))).list();
        var bySkill = courses.stream().collect(java.util.stream.Collectors.groupingBy(
                match -> new SkillLevel(match.skillId(), match.level()),
                java.util.stream.Collectors.mapping(CourseMatch::course, java.util.stream.Collectors.toList())));
        return needs.stream().map(need -> new Need(need.positionId(), need.position(), need.skillId(),
                need.skill(), need.requiredLevel(), need.employees(),
                bySkill.getOrDefault(new SkillLevel(need.skillId(), need.requiredLevel()), List.of()))).toList();
    }

    private record CourseMatch(long skillId, int level, Course course) { }
    private record SkillLevel(long skillId, int level) { }

    @GetMapping(value="/reports.csv", produces="text/csv")
    public ResponseEntity<byte[]> csv(@AuthenticationPrincipal Jwt jwt,
                                      @RequestParam(defaultValue = "") @Size(max=120) String q,
                                      @RequestParam(required = false) @Positive Long positionId) {
        var csv = new StringBuilder("\uFEFF");
        HrReportsController.append(csv, "Loại dữ liệu", "Nhân viên", "Phòng ban", "Vị trí", "Kỹ năng chính thức",
                "Chờ Manager", "Chờ HR", "HR đã xác nhận", "Đã từ chối", "Yêu cầu kỹ năng còn thiếu",
                "Lộ trình", "Lộ trình hoàn tất", "Tiến độ trung bình (%)", "Kỹ năng cần đào tạo",
                "Cấp mục tiêu", "Nhân viên còn thiếu", "Khóa học");
        for (Employee row : employeeMetrics(jwt, q, positionId)) {
            HrReportsController.append(csv, "Năng lực", row.name(), row.department(), row.position(), row.confirmed(),
                    row.pendingManager(), row.pendingHr(), row.approved(), row.rejected(), row.missing(),
                    row.roadmaps(), row.completed(), row.progress(), "", "", "", "");
        }
        var needs = training(jwt, q, positionId);
        for (Need need : needs) {
            HrReportsController.append(csv, "Nhu cầu đào tạo", "", "", need.position(), "", "", "", "", "", "", "", "", "",
                    need.skill(), need.requiredLevel(), need.employees(),
                    need.courses().stream().map(Course::title).collect(java.util.stream.Collectors.joining("; ")));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"skillpath-manager.csv\"")
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static final String TOTALS = """
            COUNT(*) AS employees, COUNT(*) AS active, COALESCE(SUM(confirmed),0) AS confirmed,
            COALESCE(SUM(pending_manager),0) AS pending_manager, COALESCE(SUM(pending_hr),0) AS pending_hr,
            COALESCE(SUM(evidence_requested),0) AS evidence_requested, COALESCE(SUM(approved),0) AS approved, COALESCE(SUM(rejected),0) AS rejected,
            COALESCE(SUM(missing),0) AS missing, COALESCE(SUM(roadmaps),0) AS roadmaps,
            COALESCE(SUM(completed),0) AS completed,
            ROUND(SUM(progress*roadmaps)/NULLIF(SUM(roadmaps),0)) AS progress
            """;

    private Summary aggregate(Jwt jwt, String q, Long positionId) {
        return bind(SCOPE + METRICS + "SELECT " + TOTALS + " FROM stats", jwt, q, positionId)
                .query(Summary.class).single();
    }

    private List<Group> groups(Jwt jwt, String q, Long positionId, String column) {
        String id = column + "_id";
        return bind(SCOPE + METRICS + "SELECT " + id + ", " + column + ", " + TOTALS
                + " FROM stats GROUP BY " + id + "," + column + " ORDER BY " + column + "," + id, jwt, q, positionId)
                .query((row, i) -> new Group(row.getObject(1, Long.class), row.getString(2),
                        new Summary(row.getLong("employees"), row.getLong("active"), row.getLong("confirmed"),
                                row.getLong("pending_manager"), row.getLong("pending_hr"), row.getLong("evidence_requested"),
                                row.getLong("approved"),
                                row.getLong("rejected"), row.getLong("missing"), row.getLong("roadmaps"),
                                row.getLong("completed"), row.getObject("progress", Integer.class)))).list();
    }

    private List<Employee> employeeMetrics(Jwt jwt, String q, Long positionId) {
        return bind(SCOPE + METRICS + "SELECT * FROM stats ORDER BY name,id", jwt, q, positionId)
                .query(Employee.class).list();
    }

    private JdbcClient.StatementSpec bind(String sql, Jwt jwt, String q, Long positionId) {
        return db.sql(sql).param("manager", jwt.getSubject()).param("person", PersonSearch.pattern(q)).param("positionId", positionId);
    }
}
