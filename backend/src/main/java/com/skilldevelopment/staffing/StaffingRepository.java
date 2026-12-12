package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class StaffingRepository {
    private static final String ASSIGNMENTS = """
            SELECT a.*,e.full_name AS employee_name,r.project_id,p.name AS project_name,r.name AS role_name,h.started_on AS actual_start
            FROM staffing_assignments a JOIN user_accounts e ON e.id=a.employee_id
            JOIN staffing_roles r ON r.id=a.role_id JOIN staffing_projects p ON p.id=r.project_id
            LEFT JOIN staffing_project_history h ON h.assignment_id=a.id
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

    Page<Assignment> assignments(Actor actor, Long project, Paging paging) {
        String where = """
                WHERE (:project IS NULL OR r.project_id=:project)
                    AND (:portal='HR' OR
                         (:portal='EMPLOYEE' AND a.employee_id=:actor) OR
                         (:portal='MANAGER' AND EXISTS (
                            SELECT 1 FROM manager_employee_scope s
                            WHERE s.employee_id=a.employee_id AND s.manager_id=:actor)))
                """;
        var rows = pageAssignments(actor, project, ASSIGNMENTS + where + " ORDER BY a.id DESC LIMIT :size OFFSET :offset")
                .param("size", paging.limit()).param("offset", paging.offset()).query(Assignment.class).list();
        long total = pageAssignments(actor, project,
                "SELECT COUNT(*) FROM staffing_assignments a JOIN staffing_roles r ON r.id=a.role_id " + where)
                .query(Long.class).single();
        return paging.of(rows, total);
    }

    private JdbcClient.StatementSpec pageAssignments(Actor actor, Long project, String sql) {
        return db.sql(sql).param("actor", actor.id()).param("portal", actor.role().name()).param("project", project);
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
