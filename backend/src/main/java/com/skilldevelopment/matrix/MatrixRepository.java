package com.skilldevelopment.matrix;

import com.skilldevelopment.people.PersonSearch;

import static com.skilldevelopment.matrix.MatrixModels.*;

import com.skilldevelopment.profile.OfficialSkillLevels;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class MatrixRepository {
    // The same live assignment view used by Employee Directory and People Search.
    private static final String SCOPE = """
            SELECT e.id, e.full_name, d.name AS department, p.name AS position, p.id AS position_id,
                   p.active AS position_active, d.id AS department_id
            FROM user_accounts e
            LEFT JOIN departments d ON d.id = e.department_id
            LEFT JOIN employee_current_positions cp ON cp.employee_id = e.id
            LEFT JOIN job_positions p ON p.id = cp.position_id
            WHERE e.active AND e.role = 'EMPLOYEE'
              AND (:role IN ('ADMIN','HR') OR EXISTS (
                  SELECT 1 FROM manager_employee_scope scope
                  WHERE scope.employee_id = e.id AND scope.manager_id = :actor))
              AND
              """ + PersonSearch.PREDICATE + """
              AND (:department = '' OR LOCATE(:department, d.name) > 0)
              AND (:position = '' OR LOCATE(:position, p.name) > 0)
              AND (:holders IS NULL OR (EXISTS (
                  SELECT 1 FROM employee_skills h JOIN skills hs ON hs.id = h.skill_id AND hs.active
                  WHERE h.employee_id = e.id AND h.skill_id = :holders AND h.level >= :threshold
              ) <> :belowTarget))
            """;

    private static final String SKILLS = """
            SELECT s.id, s.code, s.name FROM skills s
            WHERE s.active AND (:category IS NULL OR s.category = :category)
              AND (:skill = '' OR LOCATE(:skill, s.name) > 0 OR LOCATE(:skill, s.code) > 0)
            """;

    private static final String POSITION_GAPS = """
            , requirements AS (
                SELECT e.id AS employee_id, e.department, e.department_id, s.id AS skill_id, s.name,
                       req.required_level, es.level,
                       GREATEST(0, req.required_level - COALESCE(es.level, 0)) AS gap
                FROM scoped e JOIN position_skill_requirements req ON e.position_id = req.position_id
                JOIN skills s ON s.id = req.skill_id
                LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = req.skill_id
                WHERE e.position_active
            )
            """;

    record Scope(long actor, String role, Filter filter) { }
    record EmployeeRequirement(long employeeId, Requirement requirement) { }
    private final JdbcClient db;

    private final OfficialSkillLevels official;

    MatrixRepository(JdbcClient db, OfficialSkillLevels official) {
        this.db = db;
        this.official = official;
    }

    Long actor(String username, String role) {
        return db.sql("SELECT id FROM user_accounts WHERE username = :username AND active AND role = :role")
                .param("username", username).param("role", role).query(Long.class).optional().orElse(null);
    }

    boolean activeSkill(long id) {
        return db.sql("SELECT EXISTS (SELECT 1 FROM skills WHERE id = :id AND active)")
                .param("id", id).query(Boolean.class).single();
    }

    Options options(Scope scope) {
        var departments = query(scope, "SELECT DISTINCT department FROM scoped WHERE department IS NOT NULL ORDER BY department")
                .query(String.class).list();
        var positions = query(scope, "SELECT DISTINCT position FROM scoped WHERE position IS NOT NULL ORDER BY position")
                .query(String.class).list();
        return new Options(departments, positions);
    }

    long headcount(Scope scope) {
        return query(scope, "SELECT COUNT(*) FROM scoped").query(Long.class).single();
    }

    // Drive coverage from confirmed rows in scope. MySQL otherwise may pair all employees with all selected skills.
    List<Skill> skills(Scope scope, int maximum) {
        Filter filter = scope.filter();
        String ids = filter.skillIds().isEmpty() ? "" : " AND s.id IN (:skillIds)";
        var query = query(scope, ", selected AS (" + SKILLS + ids + """
                ORDER BY s.name, s.id LIMIT :maximum
                ), counts AS (
                    SELECT es.skill_id, COUNT(*) AS confirmed, SUM(es.level >= :threshold) AS met
                    FROM scoped e STRAIGHT_JOIN employee_skills es ON es.employee_id = e.id
                    STRAIGHT_JOIN selected s ON s.id = es.skill_id
                    GROUP BY es.skill_id
                )
                SELECT s.id, s.code, s.name, COALESCE(c.confirmed, 0), COALESCE(c.met, 0)
                FROM selected s LEFT JOIN counts c ON c.skill_id = s.id
                ORDER BY s.name, s.id
                """).param("maximum", maximum).param("skill", filter.skill())
                .param("category", filter.category() == null ? null : filter.category().name());
        if (!filter.skillIds().isEmpty()) query.param("skillIds", filter.skillIds());
        return query.query((r, i) -> new Skill(r.getLong(1), r.getString(2), r.getString(3),
                r.getLong(4), r.getLong(5))).list();
    }

    List<Employee> employees(Scope scope, long offset, int size) {
        return query(scope, """
                SELECT id, full_name, department, position FROM scoped
                ORDER BY full_name, id LIMIT :size OFFSET :offset
                """).param("size", size).param("offset", offset)
                .query((r, i) -> new Employee(r.getLong(1), r.getString(2), r.getString(3), r.getString(4))).list();
    }

    List<Level> levels(List<Long> employees, List<Long> skills) {
        return official.find(employees, skills).stream()
                .map(level -> new Level(level.employeeId(), level.skillId(), level.level())).toList();
    }

    List<EmployeeRequirement> requirements(Scope scope, List<Long> employees) {
        if (employees.isEmpty()) return List.of();
        return query(scope, POSITION_GAPS + """
                SELECT employee_id, skill_id, name, required_level, level, gap FROM requirements
                WHERE employee_id IN (:employees) ORDER BY employee_id, name, skill_id
                """).param("employees", employees)
                .query((r, i) -> new EmployeeRequirement(r.getLong(1), new Requirement(r.getLong(2),
                        r.getString(3), r.getInt(4), r.getObject(5, Integer.class), r.getInt(6)))).list();
    }

    PositionInsights insights(Scope scope) {
        PositionCount count = query(scope, POSITION_GAPS + """
                SELECT COUNT(DISTINCT employee_id), COUNT(DISTINCT CASE WHEN gap > 0 THEN employee_id END),
                       COALESCE(SUM(gap = 0), 0), COUNT(*) FROM requirements
                """).query((r, i) -> new PositionCount(r.getLong(1), r.getLong(2), r.getLong(3),
                r.getLong(4), MatrixCalculation.percent(r.getLong(3), r.getLong(4)))).single();

        List<DepartmentNeed> departments = query(scope, POSITION_GAPS + """
                SELECT department, COUNT(DISTINCT employee_id),
                       COUNT(DISTINCT CASE WHEN gap > 0 THEN employee_id END) AS need, SUM(gap) AS missing
                FROM requirements GROUP BY department_id, department HAVING need > 0
                ORDER BY need DESC, missing DESC, department, department_id LIMIT 10
                """).query((r, i) -> new DepartmentNeed(r.getString(1), r.getLong(2), r.getLong(3), r.getLong(4))).list();

        List<TrainingSkill> needs = query(scope, POSITION_GAPS + """
                SELECT skill_id, name, COUNT(*) AS need, SUM(gap) AS missing
                FROM requirements WHERE gap > 0 GROUP BY skill_id, name
                ORDER BY need DESC, missing DESC, skill_id LIMIT 10
                """).query((r, i) -> new TrainingSkill(r.getLong(1), r.getString(2), r.getLong(3), r.getLong(4))).list();

        List<Course> courses = query(scope, POSITION_GAPS + """
                SELECT c.id, c.title, s.name FROM skill_courses c JOIN skills s ON s.id = c.skill_id
                WHERE c.active AND EXISTS (
                    SELECT 1 FROM requirements g WHERE g.skill_id = c.skill_id AND g.gap > 0
                      AND c.target_level = g.required_level)
                ORDER BY s.name, c.title, c.id LIMIT 10
                """).query((r, i) -> new Course(r.getLong(1), r.getString(2), r.getString(3))).list();

        return new PositionInsights(count, departments, needs, courses);
    }

    private JdbcClient.StatementSpec query(Scope scope, String suffix) {
        Filter f = scope.filter();
        return db.sql("WITH scoped AS (" + SCOPE + ") " + suffix)
                .param("actor", scope.actor()).param("role", scope.role())
                .param("person", PersonSearch.pattern(f.employee())).param("department", f.department())
                .param("position", f.position()).param("holders", f.holdersOf()).param("threshold", f.threshold())
                .param("belowTarget", f.belowTarget());
    }
}
