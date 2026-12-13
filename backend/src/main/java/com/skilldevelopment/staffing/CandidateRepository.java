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
                SELECT e.id,e.full_name,e.username,d.name AS department,p.name AS position,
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
                SELECT c.id AS employee_id,c.full_name AS name,c.username,c.department,c.position,c.shortlisted,c.proposed,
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

    record RankedCandidate(long employeeId, String name, String username, String department, String position,
                           boolean shortlisted, boolean proposed, Long assignmentId, AssignmentStatus assignmentStatus,
                           ProposalStatus proposalStatus, int related, int peak) {
        CandidateRow candidate() {
            return new CandidateRow(employeeId, name, username, department, position, shortlisted, proposed, assignmentId, assignmentStatus);
        }
    }

    private static final String RELATED = """
            SELECT h.employee_id, h.assignment_id
            FROM staffing_project_history h
            JOIN staffing_assignments completed ON completed.id=h.assignment_id AND completed.status='COMPLETED'
            LEFT JOIN staffing_assignment_events assigned_event ON assigned_event.assignment_id=h.assignment_id AND assigned_event.action='ASSIGNED'
            WHERE completed.role_id=:role OR (:template IS NOT NULL AND
                JSON_UNQUOTE(JSON_EXTRACT(assigned_event.matching,'$.advanced.templatePositionId'))=CAST(:template AS CHAR))
            """;

    Page<RankedCandidate> advanced(Actor actor, Role role, boolean roleOpen, String name, boolean shortlist,
                                   boolean proposed, MatchingWindow window, List<Long> comparison, Paging paging) {
        String area = CANDIDATES + """
                , filtered AS (
                    SELECT c.* FROM candidates c
                """ + FILTER + (comparison.isEmpty() ? "" : " AND c.id IN (:comparison)") + """
                ), windows AS (
                    SELECT a.employee_id, TO_DAYS(GREATEST(a.starts_on,:from)) AS first_day,
                           TO_DAYS(LEAST(a.ends_on,:to))+1 AS next_day, a.allocation
                    FROM staffing_assignments a JOIN filtered c ON c.id=a.employee_id
                    WHERE :allocation IS NOT NULL AND a.status='ACTIVE' AND a.starts_on<=:to AND a.ends_on>=:from
                ), changes AS (
                    SELECT employee_id,first_day AS day_index,allocation AS delta FROM windows
                    UNION ALL SELECT employee_id,next_day,-allocation FROM windows
                ), totals AS (
                    SELECT employee_id,SUM(SUM(delta)) OVER (PARTITION BY employee_id ORDER BY day_index) AS peak
                    FROM changes GROUP BY employee_id,day_index
                ), peaks AS (
                    SELECT employee_id,MAX(peak) AS peak FROM totals GROUP BY employee_id
                ), scores AS (
                    SELECT c.id,
                        COALESCE(SUM(CASE WHEN es.level>=req.minimum_level THEN req.weight ELSE 0 END),0) AS met_weight,
                        COALESCE(SUM(req.weight * LEAST(COALESCE(es.level,0),req.minimum_level) *
                                     (60 DIV req.minimum_level)),0) AS attainment,
                        COALESCE(SUM(req.requirement_type='MANDATORY' AND COALESCE(es.level,0)<req.minimum_level),0)=0 AS mandatory_met
                    FROM filtered c
                    LEFT JOIN staffing_requirements req ON req.role_id=:role
                    LEFT JOIN employee_skills es ON es.employee_id=c.id AND es.skill_id=req.skill_id
                    GROUP BY c.id
                ), related AS (
                    SELECT DISTINCT matches.employee_id,matches.assignment_id FROM (
                """ + RELATED + """
                    ) matches JOIN filtered c ON c.id=matches.employee_id
                ), ranked AS (
                    SELECT c.id AS employee_id,c.full_name AS name,c.username,c.department,c.position,c.shortlisted,c.proposed,
                           a.id AS assignment_id,a.status AS assignment_status,
                           (SELECT sp.status FROM staffing_proposals sp WHERE sp.role_id=:role AND sp.employee_id=c.id
                            AND (:portal='HR' OR sp.manager_id=:actor) ORDER BY sp.id DESC LIMIT 1) AS proposal_status,
                           COALESCE(peaks.peak,0) AS peak,
                           (SELECT COUNT(*) FROM related WHERE related.employee_id=c.id) AS related,
                           (:roleOpen AND (a.id IS NULL OR a.status='CANCELLED')
                                AND (:allocation IS NULL OR COALESCE(peaks.peak,0)+:allocation<=100)) AS eligible,
                           scores.mandatory_met,scores.met_weight,scores.attainment
                    FROM filtered c JOIN scores ON scores.id=c.id LEFT JOIN peaks ON peaks.employee_id=c.id
                    LEFT JOIN staffing_assignments a ON a.id=(
                       SELECT latest.id FROM staffing_assignments latest WHERE latest.role_id=:role AND latest.employee_id=c.id
                       ORDER BY (latest.status='CANCELLED'),latest.id DESC LIMIT 1)
                )
                """;
        String criteria = """
                WHERE (:status='ANY' OR eligible=(:status='AVAILABLE'))
                  AND (:minRemaining IS NULL OR GREATEST(0,100-peak)>=:minRemaining)
                """;
        var items = bindAdvanced(area + "SELECT * FROM ranked " + criteria + """
                ORDER BY eligible DESC,mandatory_met DESC,met_weight DESC,attainment DESC,related DESC,employee_id
                LIMIT :size OFFSET :offset
                """, actor, role, roleOpen, name, shortlist, proposed, window, comparison)
                .param("size", paging.limit()).param("offset", paging.offset()).query(RankedCandidate.class).list();
        long total = bindAdvanced(area + "SELECT COUNT(*) FROM ranked " + criteria, actor, role,
                roleOpen, name, shortlist, proposed, window, comparison).query(Long.class).single();
        return paging.of(items, total);
    }

    private JdbcClient.StatementSpec bindAdvanced(String sql, Actor actor, Role role, boolean roleOpen,
                                                   String name, boolean shortlist, boolean proposed,
                                                   MatchingWindow window, List<Long> comparison) {
        var statement = db.sql(sql).param("role", role.id()).param("template", role.templatePositionId())
                .param("actor", actor.id()).param("portal", actor.role().name()).param("person", PersonSearch.pattern(name))
                .param("shortlisted", shortlist).param("proposed", proposed).param("roleOpen", roleOpen)
                .param("from", window.from()).param("to", window.to()).param("allocation", window.allocation())
                .param("status", window.availability() == null ? "ANY" : window.availability().name())
                .param("minRemaining", window.minRemaining());
        return comparison.isEmpty() ? statement : statement.param("comparison", comparison);
    }

    int related(long employee, Role role) {
        return db.sql("SELECT COUNT(DISTINCT evidence.assignment_id) FROM (" + RELATED +
                        ") evidence WHERE evidence.employee_id=:employee")
                .param("role", role.id()).param("template", role.templatePositionId()).param("employee", employee)
                .query(Integer.class).single();
    }

    List<CourseSuggestion> courses(long role, long employee) {
        return db.sql("""
                WITH suggestions AS (
                    SELECT c.id,c.skill_id,c.target_level,c.title,c.resource_url,
                           ROW_NUMBER() OVER (PARTITION BY c.skill_id ORDER BY c.title,c.id) AS position
                    FROM skill_courses c JOIN staffing_requirements r
                      ON r.role_id=:role AND r.skill_id=c.skill_id AND c.target_level=r.minimum_level
                    LEFT JOIN employee_skills es ON es.employee_id=:employee AND es.skill_id=c.skill_id
                    WHERE c.active AND COALESCE(es.level,0)<r.minimum_level
                )
                SELECT id,skill_id,target_level,title,resource_url FROM suggestions WHERE position<=3
                ORDER BY skill_id,position
                """).param("role", role).param("employee", employee).query(CourseSuggestion.class).list();
    }

    List<RoadmapSuggestion> roadmaps(long role, long employee) {
        return db.sql("""
                SELECT r.id AS roadmap_id,r.position_name,s.skill_id,s.skill_name,s.target_level,s.progress
                FROM career_roadmaps r JOIN job_positions p ON p.id=r.position_id AND p.active
                JOIN career_roadmap_steps s ON s.roadmap_id=r.id
                JOIN staffing_requirements req ON req.role_id=:role AND req.skill_id=s.skill_id
                LEFT JOIN employee_skills es ON es.employee_id=r.employee_id AND es.skill_id=s.skill_id
                WHERE r.employee_id=:employee AND s.progress<100 AND COALESCE(es.level,0)<req.minimum_level
                ORDER BY (s.target_level>=req.minimum_level) DESC, r.id DESC,s.skill_id LIMIT 12
                """).param("role", role).param("employee", employee).query(RoadmapSuggestion.class).list();
    }

    List<Experience> experience(List<Long> ids) { return experience(ids, null); }

    List<Experience> experience(List<Long> ids, Role role) {
        if (ids.isEmpty()) return List.of();
        String related = role == null ? "SELECT NULL AS employee_id,NULL AS assignment_id WHERE FALSE" : RELATED;
        var query = db.sql("WITH related AS (" + related + """
                ), experience AS (
                    SELECT employee_id, name AS project_name, project_role AS role_name,
                           started_on,ended_on,'SELF_REPORTED' AS source,id AS source_id,FALSE AS related
                    FROM employee_projects WHERE employee_id IN (:ids)
                    UNION ALL
                    SELECT h.employee_id,h.project_name,h.role_name,h.started_on,h.ended_on,'STAFFING',h.assignment_id,
                           EXISTS (SELECT 1 FROM related r WHERE r.employee_id=h.employee_id AND r.assignment_id=h.assignment_id)
                    FROM staffing_project_history h WHERE h.employee_id IN (:ids)
                ), ranked AS (
                    SELECT *,ROW_NUMBER() OVER(PARTITION BY employee_id ORDER BY related DESC,started_on DESC,source,source_id DESC) AS seq
                    FROM experience
                )
                SELECT employee_id,project_name,role_name,started_on,ended_on,source,related
                FROM ranked WHERE seq<=3 ORDER BY employee_id,seq
                """).param("ids", ids);
        if (role != null) query.param("role", role.id()).param("template", role.templatePositionId());
        return query.query(Experience.class).list();
    }
}
