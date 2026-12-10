package com.skilldevelopment.hr;

import com.skilldevelopment.position.PositionModels.Analysis;
import com.skilldevelopment.position.PositionService;
import com.skilldevelopment.position.RoadmapService;
import com.skilldevelopment.position.RoadmapService.Target;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/hr")
@PreAuthorize("hasRole('HR')")
public class HrEmployeesController {
    public record Department(long id, String name, boolean active) { }
    public record Employee(long id, String name, boolean active, Long departmentId, String department,
                           Long positionId, String position, String manager, String assignmentStatus) { }
    public record Page(List<Employee> items, long total) { }
    public record ConfirmedSkill(long id, String name, int level) { }
    public record Certificate(long id, String title, String issuer, LocalDate issuedOn, String skill, String reviewStatus) { }
    public record Profile(Employee employee, List<ConfirmedSkill> skills, List<Certificate> certificates,
                          List<Analysis> gaps, List<Target> roadmaps) { }

    private static final String EMPLOYEES = """
            FROM user_accounts e
            LEFT JOIN departments d ON d.id=e.department_id
            LEFT JOIN employee_current_positions cp ON cp.employee_id=e.id
            LEFT JOIN job_positions p ON p.id=cp.position_id
            LEFT JOIN employee_manager_assignments assignment ON assignment.employee_id=e.id
            LEFT JOIN manager_employee_scope scope ON scope.employee_id=e.id
            LEFT JOIN user_accounts m ON m.id=assignment.manager_id
            WHERE e.role='EMPLOYEE'
            """;
    private static final String COLUMNS = """
            SELECT e.id,e.full_name,e.active,d.id AS department_id,d.name AS department,
                   p.id AS position_id,p.name AS position_name,m.full_name AS manager,
                   CASE WHEN scope.manager_id IS NOT NULL THEN 'ASSIGNED'
                        WHEN assignment.employee_id IS NOT NULL THEN 'INACTIVE_ASSIGNMENT'
                        ELSE 'UNASSIGNED' END AS assignment_status
            """;
    private static final RowMapper<Employee> EMPLOYEE = (r, i) -> new Employee(r.getLong("id"),
            r.getString("full_name"), r.getBoolean("active"), r.getObject("department_id", Long.class),
            r.getString("department"), r.getObject("position_id", Long.class), r.getString("position_name"),
            r.getString("manager"), r.getString("assignment_status"));

    private final JdbcClient db;
    private final PositionService positions;
    private final RoadmapService roadmaps;

    public HrEmployeesController(JdbcClient db, PositionService positions, RoadmapService roadmaps) {
        this.db = db;
        this.positions = positions;
        this.roadmaps = roadmaps;
    }

    @GetMapping("/departments")
    public List<Department> departments() {
        return db.sql("SELECT id,name,active FROM departments ORDER BY name,id")
                .query(Department.class).list();
    }

    @GetMapping("/employees")
    @Transactional(readOnly = true)
    public Page list(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                     @RequestParam(required = false) @PositiveOrZero Long departmentId,
                     @RequestParam(required = false) @Positive Long positionId,
                     @RequestParam(required = false) Boolean active,
                     @RequestParam(defaultValue = "0") @Min(0) int page,
                     @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        String scope = EMPLOYEES + """
                AND (:q='' OR LOCATE(:q,e.full_name)>0)
                AND (:departmentId IS NULL OR COALESCE(d.id,0)=:departmentId)
                AND (:positionId IS NULL OR p.id=:positionId)
                AND (:active IS NULL OR e.active=:active)
                """;
        var items = filter(COLUMNS + scope + " ORDER BY e.full_name,e.id LIMIT :size OFFSET :offset",
                q, departmentId, positionId, active).param("size", size).param("offset", (long) page * size)
                .query(EMPLOYEE).list();
        long total = filter("SELECT COUNT(*) " + scope, q, departmentId, positionId, active)
                .query(Long.class).single();
        return new Page(items, total);
    }

    @GetMapping("/employees/{id}")
    @Transactional(readOnly = true)
    public Profile profile(@PathVariable @Positive long id, @AuthenticationPrincipal Jwt jwt) {
        Employee employee = db.sql(COLUMNS + EMPLOYEES + " AND e.id=:id").param("id", id)
                .query(EMPLOYEE).optional().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân viên"));
        var skills = db.sql("""
                SELECT s.id,s.name,es.level FROM employee_skills es JOIN skills s ON s.id=es.skill_id
                WHERE es.employee_id=:id ORDER BY s.name,s.id
                """).param("id", id).query(ConfirmedSkill.class).list();
        var certificates = db.sql("""
                SELECT f.id,f.title,f.issuer,f.issued_on,s.name AS skill,r.status AS review_status
                FROM skill_evidence f JOIN skills s ON s.id=f.skill_id
                LEFT JOIN skill_update_requests r ON r.id=f.request_id
                WHERE f.employee_id=:id ORDER BY f.uploaded_at DESC,f.id DESC
                """).param("id", id).query(Certificate.class).list();
        var targets = roadmaps.forEmployee(id, jwt.getSubject(), "HR");
        var positionIds = new java.util.LinkedHashSet<Long>();
        if (employee.positionId() != null) positionIds.add(employee.positionId());
        targets.forEach(target -> positionIds.add(target.positionId()));
        var gaps = positionIds.stream().flatMap(positionId -> positions.analyzeForHr(positionId, id).stream()).toList();
        return new Profile(employee, skills, certificates, gaps, targets);
    }

    private JdbcClient.StatementSpec filter(String sql, String q, Long departmentId, Long positionId, Boolean active) {
        return db.sql(sql).param("q", q.strip()).param("departmentId", departmentId)
                .param("positionId", positionId).param("active", active);
    }
}

