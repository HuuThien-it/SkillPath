package com.skilldevelopment.dashboard;

import com.skilldevelopment.dashboard.DepartmentCompetencyService.DepartmentStats;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/hr")
@PreAuthorize("hasRole('HR')")
public class HrReportsController {
    public record TrainingNeed(Long departmentId, String department, long positionId, String position,
                               long skillId, String skill, int requiredLevel, long employees, long courses) { }
    public record Report(List<DepartmentStats> departments, long missingRequirements,
                         Map<Long, Long> missingByDepartment) { }
    private record DepartmentGap(long departmentId, long missing) { }
    private static final String TRAINING = """
            WITH people AS (
                SELECT e.id,e.department_id FROM user_accounts e
                WHERE e.role='EMPLOYEE' AND e.active
                  AND (:departmentId IS NULL OR COALESCE(e.department_id,0)=:departmentId)
            ), targets AS (
                SELECT e.id,e.department_id,cp.position_id FROM people e
                JOIN employee_current_positions cp ON cp.employee_id=e.id
                UNION DISTINCT
                SELECT e.id,e.department_id,r.position_id FROM people e
                JOIN career_roadmaps r ON r.employee_id=e.id
            ), gaps AS (
                SELECT t.department_id,t.position_id,req.skill_id,req.required_level,COUNT(*) AS employees
                FROM targets t JOIN job_positions p ON p.id=t.position_id AND p.active
                JOIN position_skill_requirements req ON req.position_id=t.position_id
                LEFT JOIN employee_skills es ON es.employee_id=t.id AND es.skill_id=req.skill_id
                WHERE (:positionId IS NULL OR t.position_id=:positionId)
                  AND req.required_level>COALESCE(es.level,0)
                GROUP BY t.department_id,t.position_id,req.skill_id,req.required_level
            )
            """;
    private final JdbcClient db;
    private final DepartmentCompetencyService competencies;

    public HrReportsController(JdbcClient db, DepartmentCompetencyService competencies) {
        this.db = db;
        this.competencies = competencies;
    }

    @GetMapping("/training-needs")
    public List<TrainingNeed> training(@RequestParam(required = false) @PositiveOrZero Long departmentId,
                                       @RequestParam(required = false) @Positive Long positionId) {
        return trainingQuery("""
                SELECT g.department_id,d.name AS department,p.id AS position_id,p.name AS position,
                       s.id AS skill_id,s.name AS skill,g.required_level,g.employees,
                       (SELECT COUNT(*) FROM skill_courses c
                        WHERE c.skill_id=g.skill_id AND c.target_level=g.required_level AND c.active) AS courses
                FROM gaps g LEFT JOIN departments d ON d.id=g.department_id
                JOIN job_positions p ON p.id=g.position_id JOIN skills s ON s.id=g.skill_id
                ORDER BY d.id IS NULL,d.name,p.name,s.name,s.id
                """, departmentId, positionId).query(TrainingNeed.class).list();
    }

    @GetMapping("/reports")
    @Transactional(readOnly = true)
    public Report report(@RequestParam(required = false) @PositiveOrZero Long departmentId,
                         @RequestParam(required = false) @Positive Long positionId) {
        return load(departmentId, positionId);
    }

    @GetMapping(value = "/reports.csv", produces = "text/csv")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> csv(@RequestParam(required = false) @PositiveOrZero Long departmentId,
                                      @RequestParam(required = false) @Positive Long positionId) {
        Report report = load(departmentId, positionId);
        var csv = new StringBuilder("\uFEFF");
        append(csv, "Phòng ban", "Nhân viên", "Kỹ năng đã xác nhận", "Chờ Manager", "Chờ HR",
                "Lộ trình", "Lộ trình hoàn tất", "Tiến độ trung bình (%)", "Yêu cầu kỹ năng còn thiếu");
        for (DepartmentStats row : report.departments()) {
            append(csv, Objects.requireNonNullElse(row.name(), "Chưa có phòng ban"), row.employees(),
                    row.confirmedSkills(), row.pendingManager(), row.pendingHr(), row.roadmaps(),
                    row.completedRoadmaps(), row.averageProgress(),
                    report.missingByDepartment().getOrDefault(Objects.requireNonNullElse(row.departmentId(), 0L), 0L));
        }
        return ResponseEntity.ok().contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"skillpath-hr.csv\"")
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    private Report load(Long departmentId, Long positionId) {
        var departments = competencies.summarizeForHr(departmentId, positionId);
        var missingByDepartment = trainingQuery("""
                SELECT COALESCE(department_id,0) AS department_id,SUM(employees) AS missing
                FROM gaps GROUP BY department_id
                """, departmentId, positionId).query(DepartmentGap.class).list().stream()
                .collect(Collectors.toMap(DepartmentGap::departmentId, DepartmentGap::missing));
        long missing = missingByDepartment.values().stream().mapToLong(Long::longValue).sum();
        return new Report(departments, missing, missingByDepartment);
    }

    private JdbcClient.StatementSpec trainingQuery(String select, Long departmentId, Long positionId) {
        return db.sql(TRAINING + select).param("departmentId", departmentId).param("positionId", positionId);
    }

    private static void append(StringBuilder csv, Object... values) {
        csv.append(Stream.of(values).map(HrReportsController::cell).collect(Collectors.joining(","))).append("\r\n");
    }

    private static String cell(Object value) {
        String text = Objects.toString(value, "");
        if (value instanceof String && (text.stripLeading().matches("(?s)^[=+@-].*")
                || (!text.isEmpty() && Character.isISOControl(text.charAt(0))))) {
            text = "'" + text;
        }
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }
}

