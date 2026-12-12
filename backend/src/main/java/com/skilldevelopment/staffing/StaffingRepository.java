package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class StaffingRepository {
    private static final String ASSIGNMENT_SOURCE = """
            FROM staffing_assignments a JOIN user_accounts e ON e.id=a.employee_id
            JOIN staffing_roles r ON r.id=a.role_id JOIN staffing_projects p ON p.id=r.project_id
            """;
    private static final String ASSIGNMENTS = """
            SELECT a.*,e.full_name AS employee_name,e.active AS employee_active,r.project_id,p.name AS project_name,r.name AS role_name,h.started_on AS actual_start
            """ + ASSIGNMENT_SOURCE + " LEFT JOIN staffing_project_history h ON h.assignment_id=a.id ";
    private static final String ASSIGNMENT_SCOPE = """
            (:portal='HR' OR
             (:portal='EMPLOYEE' AND a.employee_id=:actor) OR
             (:portal='MANAGER' AND EXISTS (
                SELECT 1 FROM manager_employee_scope s
                WHERE s.employee_id=a.employee_id AND s.manager_id=:actor)))
            """;
    private static final String ACTIVE_PROJECTS = """
            WITH role_totals AS (
                SELECT r.id,r.project_id,r.seats,
                       (SELECT COUNT(*) FROM staffing_assignments a
                        WHERE a.role_id=r.id AND a.status<>'CANCELLED') AS filled
                FROM staffing_roles r JOIN staffing_projects p ON p.id=r.project_id
                WHERE p.status IN ('OPEN','IN_PROGRESS')
            )
            """;
    private final JdbcClient db;

    StaffingRepository(JdbcClient db) { this.db = db; }

    Assignment assignment(long id) {
        return db.sql(ASSIGNMENTS + " WHERE a.id=:id").param("id", id).query(Assignment.class)
                .optional().orElseThrow(StaffingAccess::missing);
    }

    List<Assignment> activeAssignments(long projectId) {
        return db.sql(ASSIGNMENTS + " WHERE r.project_id=:project AND a.status='ACTIVE' ORDER BY a.id")
                .param("project", projectId).query(Assignment.class).list();
    }

    boolean hasDuplicate(long role, long employee) {
        return db.sql("SELECT EXISTS(SELECT 1 FROM staffing_assignments WHERE role_id=:role AND reserved_employee=:employee)")
                .param("role", role).param("employee", employee).query(Boolean.class).single();
    }

    List<Workload.Allocation> workload(List<Long> employees, LocalDate from, LocalDate until, long except) {
        if (employees.isEmpty()) return List.of();
        return db.sql("""
                SELECT employee_id,starts_on,ends_on,allocation FROM staffing_assignments
                WHERE employee_id IN (:employees) AND status='ACTIVE' AND starts_on<=:until AND ends_on>=:from AND id<>:except
                """).param("employees", employees).param("from", from).param("until", until)
                .param("except", except).query(Workload.Allocation.class).list();
    }

    Page<Assignment> assignments(Actor actor, Long project, Paging paging, AssignmentFilters filters) {
        String where = " WHERE " + ASSIGNMENT_SCOPE + """
                AND (:project IS NULL OR r.project_id=:project)
                AND (:filterProject IS NULL OR r.project_id=:filterProject)
                AND (:assignmentId IS NULL OR a.id=:assignmentId)
                AND (:department IS NULL OR e.department_id=:department)
                AND (:role IS NULL OR a.role_id=:role)
                AND (:status IS NULL OR a.status=:status)
                AND (:fromDate IS NULL OR a.ends_on>=:fromDate)
                AND (:toDate IS NULL OR a.starts_on<=:toDate)
                AND (:minAllocation IS NULL OR a.allocation>=:minAllocation)
                AND (:maxAllocation IS NULL OR a.allocation<=:maxAllocation)
                AND (:employee IS NULL
                    OR REPLACE(LOWER(e.full_name) COLLATE utf8mb4_bin, 'đ', 'd')
                        COLLATE utf8mb4_0900_ai_ci LIKE :employee ESCAPE '!'
                    OR REPLACE(LOWER(e.username) COLLATE utf8mb4_bin, 'đ', 'd')
                        COLLATE utf8mb4_0900_ai_ci LIKE :employee ESCAPE '!')
                """;
        String workload = "";
        if (filters.minWorkload() != null || filters.maxWorkload() != null) {
            workload = """
                     LEFT JOIN (
                        SELECT employee_id,SUM(allocation) AS total FROM staffing_assignments
                        WHERE status='ACTIVE' AND starts_on<=:workloadOn AND ends_on>=:workloadOn
                        GROUP BY employee_id
                     ) w ON w.employee_id=a.employee_id
                    """;
            where += """
                    AND (:minWorkload IS NULL OR COALESCE(w.total,0)>=:minWorkload)
                    AND (:maxWorkload IS NULL OR COALESCE(w.total,0)<=:maxWorkload)
                    """;
        }
        var rows = pageAssignments(actor, project, filters,
                ASSIGNMENTS + workload + where + " ORDER BY a.id DESC LIMIT :size OFFSET :offset")
                .param("size", paging.limit()).param("offset", paging.offset()).query(Assignment.class).list();
        long total = pageAssignments(actor, project, filters, "SELECT COUNT(*) " + ASSIGNMENT_SOURCE + workload + where)
                .query(Long.class).single();
        return paging.of(rows, total);
    }

    AssignmentFilterOptions assignmentFilterOptions(Actor actor) {
        String scoped = ASSIGNMENT_SOURCE + " WHERE " + ASSIGNMENT_SCOPE;
        var projects = scoped(actor, "SELECT DISTINCT p.id,p.name " + scoped + " ORDER BY p.name,p.id")
                .query(Option.class).list();
        var departments = scoped(actor, "SELECT DISTINCT d.id,d.name " + ASSIGNMENT_SOURCE
                + " JOIN departments d ON d.id=e.department_id WHERE " + ASSIGNMENT_SCOPE + " ORDER BY d.name,d.id")
                .query(Option.class).list();
        var roles = scoped(actor, "SELECT DISTINCT r.id,r.project_id,r.name " + scoped + " ORDER BY r.name,r.id")
                .query(AssignmentRoleOption.class).list();
        return new AssignmentFilterOptions(projects, departments, roles);
    }

    private JdbcClient.StatementSpec scoped(Actor actor, String sql) {
        return db.sql(sql).param("actor", actor.id()).param("portal", actor.role().name());
    }

    private JdbcClient.StatementSpec pageAssignments(Actor actor, Long project, AssignmentFilters filters, String sql) {
        var statement = scoped(actor, sql).param("project", project).param("filterProject", filters.projectId())
                .param("assignmentId", filters.assignmentId()).param("department", filters.departmentId()).param("role", filters.roleId())
                .param("status", filters.status() == null ? null : filters.status().name())
                .param("fromDate", filters.from()).param("toDate", filters.to())
                .param("minAllocation", filters.minAllocation()).param("maxAllocation", filters.maxAllocation())
                .param("employee", EmployeeSearch.pattern(filters.employee()));
        if (filters.minWorkload() != null || filters.maxWorkload() != null) {
            statement.param("workloadOn", filters.workloadOn()).param("minWorkload", filters.minWorkload())
                    .param("maxWorkload", filters.maxWorkload());
        }
        return statement;
    }

    Page<AssignmentEvent> history(long project, Paging paging) {
        String from = """
                FROM staffing_assignment_events ev JOIN staffing_assignments a ON ev.assignment_id=a.id
                JOIN staffing_roles r ON a.role_id=r.id WHERE r.project_id=:project
                """;
        List<AssignmentEvent> items = db.sql("SELECT ev.* " + from + " ORDER BY ev.id DESC LIMIT :size OFFSET :offset")
                .param("project", project).param("size", paging.limit()).param("offset", paging.offset())
                .query(AssignmentEvent.class).list();
        long total = db.sql("SELECT COUNT(*) " + from).param("project", project).query(Long.class).single();
        return paging.of(items, total);
    }

    record Impact(long roleId, int count) {}

    List<Impact> requirementImpact(List<Long> roles) {
        if (roles.isEmpty()) return List.of();
        return db.sql("""
                SELECT a.role_id,COUNT(*) AS count FROM staffing_assignments a
                WHERE a.role_id IN (:roles) AND a.status='ACTIVE' AND EXISTS (
                    SELECT 1 FROM staffing_requirements req
                    LEFT JOIN employee_skills es ON es.skill_id=req.skill_id AND es.employee_id=a.employee_id
                    WHERE req.role_id=a.role_id AND COALESCE(es.level,0)<req.minimum_level)
                GROUP BY a.role_id
                """).param("roles", roles).query(Impact.class).list();
    }

    record Totals(long open, long inProgress, long seats, long filled) {}

    Dashboard dashboard(boolean hr, LocalDate today) {
        Totals totals = db.sql(ACTIVE_PROJECTS + """
                SELECT (SELECT COUNT(*) FROM staffing_projects WHERE status='OPEN') AS open,
                       (SELECT COUNT(*) FROM staffing_projects WHERE status='IN_PROGRESS') AS in_progress,
                       COALESCE(SUM(seats),0) AS seats,COALESCE(SUM(filled),0) AS filled FROM role_totals
                """).query(Totals.class).single();
        List<NamedCount> demand = db.sql(ACTIVE_PROJECTS + """
                SELECT s.id,s.name,SUM(rt.seats-rt.filled) AS count FROM role_totals rt
                JOIN staffing_requirements req ON req.role_id=rt.id JOIN skills s ON s.id=req.skill_id
                WHERE rt.seats>rt.filled GROUP BY s.id,s.name ORDER BY count DESC,s.id LIMIT 10
                """).query(NamedCount.class).list();
        List<NamedCount> allocation = hr ? db.sql("""
                SELECT e.id,e.full_name AS name,SUM(a.allocation) AS count
                FROM staffing_assignments a JOIN user_accounts e ON e.id=a.employee_id
                WHERE a.status='ACTIVE' AND a.starts_on<=:today AND a.ends_on>=:today AND e.active AND e.role='EMPLOYEE'
                GROUP BY e.id,e.full_name ORDER BY count DESC,e.id LIMIT 10
                """).param("today", today).query(NamedCount.class).list() : List.of();
        List<NamedCount> atRisk = db.sql(ACTIVE_PROJECTS + """
                SELECT p.id,p.name,SUM(rt.seats-rt.filled) AS count FROM role_totals rt
                JOIN staffing_projects p ON p.id=rt.project_id
                GROUP BY p.id,p.name HAVING count>0 ORDER BY count DESC,p.id LIMIT 10
                """).query(NamedCount.class).list();
        return new Dashboard(totals.open(), totals.inProgress(), totals.seats(), totals.filled(),
                totals.seats()-totals.filled(), CandidateMatchingCalculator.percentage(totals.filled(), totals.seats()),
                demand, allocation, atRisk);
    }
}
