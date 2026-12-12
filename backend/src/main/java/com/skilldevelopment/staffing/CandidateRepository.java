package com.skilldevelopment.staffing;

import com.skilldevelopment.people.PersonSearch;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class CandidateRepository {
    private static final String CANDIDATES = """
            WITH candidates AS (
                SELECT e.id,e.full_name,d.name AS department,p.name AS position,
                       EXISTS (SELECT 1 FROM staffing_shortlist s WHERE s.role_id=:role AND s.employee_id=e.id) AS shortlisted,
                       EXISTS (SELECT 1 FROM staffing_proposals sp JOIN manager_employee_scope ms
                              ON ms.employee_id=sp.employee_id AND ms.manager_id=sp.manager_id
                              WHERE sp.role_id=:role AND sp.employee_id=e.id
                                AND (:portal='HR' OR sp.manager_id=:actor)) AS proposed
                FROM user_accounts e
                LEFT JOIN departments d ON d.id=e.department_id
                LEFT JOIN employee_current_positions cp ON cp.employee_id=e.id
                LEFT JOIN job_positions p ON p.id=cp.position_id
                WHERE e.active AND e.role='EMPLOYEE'
                  AND (:portal='HR' OR EXISTS (SELECT 1 FROM manager_employee_scope scope
                                              WHERE scope.employee_id=e.id AND scope.manager_id=:actor))
                  AND
                  """ + PersonSearch.PREDICATE + """
            )
            """;
    private static final String FILTER = """
            WHERE (NOT :shortlisted OR c.shortlisted) AND (NOT :proposed OR c.proposed)
            """;
    private final JdbcClient db;

    CandidateRepository(JdbcClient db) { this.db = db; }

    Page<CandidateRow> candidates(Actor actor, long role, String name, boolean shortlist, boolean proposed, Paging paging) {
        // The denominator is constant across a role. Rank by the unrounded numerator.
        var rows = scoped(actor, role, name, shortlist, proposed, """
                , scores AS (
                    SELECT c.id,COALESCE(SUM(es.level >= req.minimum_level),0) AS met,
                           COALESCE(SUM(GREATEST(0,req.minimum_level-COALESCE(es.level,0))),0) AS gap
                    FROM candidates c
                    LEFT JOIN staffing_requirements req ON req.role_id=:role
                    LEFT JOIN employee_skills es ON es.employee_id=c.id AND es.skill_id=req.skill_id
                """ + FILTER + """
                    GROUP BY c.id
                    ORDER BY met DESC,gap,c.id LIMIT :size OFFSET :offset
                )
                SELECT c.id AS employee_id,c.full_name AS name,c.department,c.position,c.shortlisted,c.proposed,
                       a.id AS assignment_id,a.status AS assignment_status
                FROM scores sc STRAIGHT_JOIN candidates c ON c.id=sc.id
                LEFT JOIN staffing_assignments a ON a.id=(
                     SELECT latest.id FROM staffing_assignments latest WHERE latest.role_id=:role AND latest.employee_id=c.id
                     ORDER BY (latest.status='CANCELLED'),latest.id DESC LIMIT 1)
                ORDER BY sc.met DESC,sc.gap,c.id
                """).param("size", paging.limit()).param("offset", paging.offset()).query(CandidateRow.class).list();
        long total = scoped(actor, role, name, shortlist, proposed, "SELECT COUNT(*) FROM candidates c " + FILTER)
                .query(Long.class).single();
        return paging.of(rows, total);
    }

    private JdbcClient.StatementSpec scoped(Actor actor, long role, String name, boolean shortlist,
                                            boolean proposed, String sql) {
        return db.sql(CANDIDATES + sql).param("role", role).param("actor", actor.id()).param("portal", actor.role().name())
                .param("person", PersonSearch.pattern(name)).param("shortlisted", shortlist).param("proposed", proposed);
    }

    List<Experience> experience(List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return db.sql("""
                WITH experience AS (
                    SELECT employee_id, name AS project_name, project_role AS role_name,
                           started_on,ended_on,'SELF_REPORTED' AS source,id AS source_id
                    FROM employee_projects WHERE employee_id IN (:ids)
                    UNION ALL
                    SELECT employee_id,project_name,role_name,started_on,ended_on,'STAFFING',assignment_id
                    FROM staffing_project_history WHERE employee_id IN (:ids)
                ), ranked AS (
                    SELECT *,ROW_NUMBER() OVER(PARTITION BY employee_id ORDER BY started_on DESC,source,source_id DESC) AS seq
                    FROM experience
                )
                SELECT employee_id,project_name,role_name,started_on,ended_on,source
                FROM ranked WHERE seq<=3 ORDER BY employee_id,seq
                """).param("ids", ids).query(Experience.class).list();
    }
}
