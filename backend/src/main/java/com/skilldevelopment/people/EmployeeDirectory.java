package com.skilldevelopment.people;

import com.skilldevelopment.position.PositionModels.Analysis;
import com.skilldevelopment.position.PositionService;
import com.skilldevelopment.position.RoadmapService;
import com.skilldevelopment.position.RoadmapService.Target;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmployeeDirectory {
    public record Department(long id, String name, boolean active) { }
    public record Employee(long id, String name, boolean active, Long departmentId, String department,
                           Long positionId, String position, String manager, String assignmentStatus, String username) { }
    public record Page(List<Employee> items, long total, Map<Long, List<ConfirmedSkill>> skillTags) { }
    private record DirectorySkill(long employeeId, ConfirmedSkill skill) { }
    public record ConfirmedSkill(long id, String name, int level) { }
    public record Certificate(long id, String title, String issuer, LocalDate issuedOn, String skill, String reviewStatus) { }
    public record Profile(Employee employee, List<ConfirmedSkill> skills, List<Certificate> certificates,
                          List<Analysis> gaps, List<Target> roadmaps, List<EmployeeProjects.Project> projects) { }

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
            SELECT e.id,e.full_name,e.username,e.active,d.id AS department_id,d.name AS department,
                   p.id AS position_id,p.name AS position_name,m.full_name AS manager,
                   CASE WHEN scope.manager_id IS NOT NULL THEN 'ASSIGNED'
                        WHEN assignment.employee_id IS NOT NULL THEN 'INACTIVE_ASSIGNMENT'
                        ELSE 'UNASSIGNED' END AS assignment_status
            """;
    private static final RowMapper<Employee> EMPLOYEE = (r, i) -> new Employee(r.getLong("id"),
            r.getString("full_name"), r.getBoolean("active"), r.getObject("department_id", Long.class),
            r.getString("department"), r.getObject("position_id", Long.class), r.getString("position_name"),
            r.getString("manager"), r.getString("assignment_status"), r.getString("username"));

    private final JdbcClient db;
    private final PositionService positions;
    private final RoadmapService roadmaps;

    private final EmployeeProjects projects;

    public EmployeeDirectory(JdbcClient db, PositionService positions, RoadmapService roadmaps, EmployeeProjects projects) {
        this.db = db;
        this.positions = positions;
        this.roadmaps = roadmaps;
        this.projects = projects;
    }

    public List<Department> departments() {
        return db.sql("SELECT id,name,active FROM departments ORDER BY name,id")
                .query(Department.class).list();
    }

    @Transactional(readOnly = true)
    public Page list(String manager, String q, Long departmentId, Long positionId, Boolean active,
                     Long skillId, Integer minLevel, String certificate, String project, int page, int size) {
        String scope = EMPLOYEES + """
                AND (:manager IS NULL OR (scope.manager_id IS NOT NULL AND m.username=:manager))
                AND
                """ + PersonSearch.PREDICATE + """
                AND (:departmentId IS NULL OR COALESCE(d.id,0)=:departmentId)
                AND (:positionId IS NULL OR p.id=:positionId)
                AND (:active IS NULL OR e.active=:active)
                AND (:project='' OR EXISTS (
                    SELECT 1 FROM employee_projects ep WHERE ep.employee_id=e.id AND (
                        LOCATE(:project,ep.name)>0 OR LOCATE(:project,ep.project_role)>0
                        OR LOCATE(:project,ep.technologies)>0 OR EXISTS (
                            SELECT 1 FROM employee_project_skills ps JOIN skills s ON s.id=ps.skill_id
                            WHERE ps.project_id=ep.id AND LOCATE(:project,s.name)>0
                        )
                    )
                ) OR EXISTS (
                    SELECT 1 FROM staffing_project_history h WHERE h.employee_id=e.id AND (
                        LOCATE(:project,h.project_name)>0 OR LOCATE(:project,h.role_name)>0)
                ))
                AND ((:skillId IS NULL AND :minLevel IS NULL) OR EXISTS (
                    SELECT 1 FROM employee_skills es WHERE es.employee_id=e.id
                      AND (:skillId IS NULL OR es.skill_id=:skillId)
                      AND (:minLevel IS NULL OR es.level>=:minLevel)
                ))
                AND (:certificate='' OR EXISTS (
                    SELECT 1 FROM skill_evidence f WHERE f.employee_id=e.id
                      AND (:skillId IS NULL OR f.skill_id=:skillId)
                      AND (LOCATE(:certificate,f.title)>0 OR LOCATE(:certificate,f.issuer)>0)
                ))
                """;
        var items = filter(COLUMNS + scope + " ORDER BY e.full_name,e.id LIMIT :size OFFSET :offset",
                manager, q, departmentId, positionId, active, skillId, minLevel, certificate, project).param("size", size).param("offset", (long) page * size)
                .query(EMPLOYEE).list();
        long total = filter("SELECT COUNT(*) " + scope, manager, q, departmentId, positionId, active, skillId, minLevel, certificate, project)
                .query(Long.class).single();
        return new Page(items, total, skillTags(items));
    }

    private Map<Long, List<ConfirmedSkill>> skillTags(List<Employee> items) {
        if (items.isEmpty()) return Map.of();
        return db.sql("""
                WITH ranked AS (
                    SELECT es.employee_id, s.id, s.name, es.level,
                           ROW_NUMBER() OVER (PARTITION BY es.employee_id ORDER BY es.level DESC, s.name, s.id) AS rn
                    FROM employee_skills es JOIN skills s ON s.id=es.skill_id
                    WHERE es.employee_id IN (:employees)
                )
                SELECT employee_id,id,name,level FROM ranked WHERE rn<=3 ORDER BY employee_id,rn
                """).param("employees", items.stream().map(Employee::id).toList())
                .query((r, i) -> new DirectorySkill(r.getLong("employee_id"),
                        new ConfirmedSkill(r.getLong("id"), r.getString("name"), r.getInt("level"))))
                .list().stream().collect(Collectors.groupingBy(DirectorySkill::employeeId,
                        Collectors.mapping(DirectorySkill::skill, Collectors.toList())));
    }

    public Employee self(long id, String username) {
        return db.sql(COLUMNS + EMPLOYEES + " AND e.id=:id AND e.username=:username AND e.active")
                .param("id", id).param("username", username).query(EMPLOYEE).single();
    }

    @Transactional(readOnly = true)
    public Profile profile(long id, String username, String role) {
        Employee employee = db.sql(COLUMNS + EMPLOYEES + """
                AND e.id=:id AND (:role='HR' OR (scope.manager_id IS NOT NULL AND m.username=:username))
                """).param("id", id).param("username", username).param("role", role)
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
        var targets = roadmaps.forEmployee(id, username, role);
        var positionIds = new java.util.LinkedHashSet<Long>();
        if (employee.positionId() != null) positionIds.add(employee.positionId());
        targets.forEach(target -> positionIds.add(target.positionId()));
        var gaps = positionIds.stream().flatMap(positionId -> positions.analyzeForHr(positionId, id).stream()).toList();
        return new Profile(employee, skills, certificates, gaps, targets, projects.list(id));
    }

    private JdbcClient.StatementSpec filter(String sql, String manager, String q, Long departmentId, Long positionId,
                                            Boolean active, Long skillId, Integer minLevel, String certificate, String project) {
        return db.sql(sql).param("manager", manager).param("person", PersonSearch.pattern(q)).param("departmentId", departmentId)
                .param("positionId", positionId).param("active", active).param("skillId", skillId)
                .param("minLevel", minLevel).param("certificate", certificate.strip()).param("project", project.strip());
    }
}
