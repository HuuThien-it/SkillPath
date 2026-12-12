package com.skilldevelopment.people;

import com.skilldevelopment.people.PeopleSearchService.Criteria;
import com.skilldevelopment.people.PeopleSearchService.Match;
import com.skilldevelopment.people.PeopleSearchService.Saved;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PeopleSearchRepository {
    private static final String FILTER = """
            FROM user_accounts e
            LEFT JOIN departments d ON d.id=e.department_id
            LEFT JOIN employee_current_positions cp ON cp.employee_id=e.id
            LEFT JOIN job_positions p ON p.id=cp.position_id
            LEFT JOIN employee_skills es ON es.employee_id=e.id AND es.skill_id=:skill
            LEFT JOIN skills s ON s.id=es.skill_id AND s.active
            WHERE e.role='EMPLOYEE' AND e.active
              AND (:role='HR' OR (:role='MANAGER' AND EXISTS (
                  SELECT 1 FROM manager_employee_scope a JOIN user_accounts m ON m.id=a.manager_id
                  WHERE a.employee_id=e.id AND m.username=:username)))
              AND
              """ + PersonSearch.PREDICATE + """
              AND (:department='' OR LOCATE(:department,d.name)>0)
              AND (:position='' OR LOCATE(:position,p.name)>0)
              AND (:skill IS NULL OR (s.id IS NOT NULL AND es.level>=:level))
              AND (:skill IS NOT NULL OR :level=1 OR EXISTS (
                  SELECT 1 FROM employee_skills degree JOIN skills ds ON ds.id=degree.skill_id AND ds.active
                  WHERE degree.employee_id=e.id AND degree.level>=:level))
              AND (:certificate='' OR EXISTS (
                  SELECT 1 FROM skill_evidence f WHERE f.employee_id=e.id
                    AND (:skill IS NULL OR f.skill_id=:skill)
                    AND (LOCATE(:certificate,f.title)>0 OR LOCATE(:certificate,f.issuer)>0)))
              AND ((:project='' AND :technology='' AND :projectSkill IS NULL) OR EXISTS (
                  SELECT 1 FROM employee_projects ep WHERE ep.employee_id=e.id
                    AND (:project='' OR LOCATE(:project,ep.name)>0 OR LOCATE(:project,ep.description)>0)
                    AND (:technology='' OR LOCATE(:technology,ep.technologies)>0)
                    AND (:projectSkill IS NULL OR EXISTS (
                        SELECT 1 FROM employee_project_skills eps
                        WHERE eps.project_id=ep.id AND eps.skill_id=:projectSkill)))
                  OR (:technology='' AND :projectSkill IS NULL AND EXISTS (
                      SELECT 1 FROM staffing_project_history h WHERE h.employee_id=e.id
                      AND (LOCATE(:project,h.project_name)>0 OR LOCATE(:project,h.description)>0))))
            """;
    private final JdbcClient db;

    public PeopleSearchRepository(JdbcClient db) {
        this.db = db;
    }

    List<Match> find(String username, String role, Criteria criteria, long offset, int size) {
        return bind(db.sql("""
                SELECT e.id,e.full_name,d.name AS department,p.name AS position,s.name AS skill_name,es.level
                """ + FILTER + " ORDER BY es.level DESC,e.full_name,e.id LIMIT :size OFFSET :offset"), criteria)
                .param("username", username).param("role", role).param("size", size).param("offset", offset)
                .query((r, i) -> new Match(r.getLong("id"), r.getString("full_name"), r.getString("skill_name"),
                        r.getInt("level"), !criteria.certificate().isEmpty(), r.getString("department"),
                        r.getString("position"))).list();
    }

    long count(String username, String role, Criteria criteria) {
        return bind(db.sql("SELECT COUNT(*) " + FILTER), criteria)
                .param("username", username).param("role", role).query(Long.class).single();
    }

    void save(String username, String label, Criteria criteria) {
        bind(db.sql("""
                INSERT INTO people_search_filters (owner_id,label,employee_name,department,job_position,skill_id,
                    min_level,certificate,project,technology,project_skill_id)
                SELECT id,:label,:name,:department,:position,:skill,:level,:certificate,:project,:technology,:projectSkill
                FROM user_accounts WHERE username=:username AND active AND role IN ('HR','MANAGER')
                ON DUPLICATE KEY UPDATE employee_name=:name,department=:department,job_position=:position,
                    skill_id=:skill,min_level=:level,certificate=:certificate,project=:project,
                    technology=:technology,project_skill_id=:projectSkill
                """), criteria).param("username", username).param("label", label).param("name", criteria.name()).update();
    }

    List<Saved> saved(String username, int page) {
        return db.sql("""
                SELECT f.* FROM people_search_filters f JOIN user_accounts u ON u.id=f.owner_id
                WHERE u.username=:username AND u.active AND u.role IN ('HR','MANAGER')
                ORDER BY f.id DESC LIMIT 50 OFFSET :offset
                """).param("username", username).param("offset", (long) page * 50)
                .query((r, i) -> new Saved(r.getLong("id"), r.getString("label"),
                        new Criteria(r.getString("employee_name"), r.getString("department"),
                                r.getString("job_position"), r.getObject("skill_id", Long.class),
                                r.getInt("min_level"), r.getString("certificate"), r.getString("project"),
                                r.getString("technology"), r.getObject("project_skill_id", Long.class)))).list();
    }

    boolean delete(String username, long id) {
        return db.sql("""
                DELETE f FROM people_search_filters f JOIN user_accounts u ON u.id=f.owner_id
                WHERE f.id=:id AND u.username=:username AND u.active AND u.role IN ('HR','MANAGER')
                """).param("id", id).param("username", username).update() == 1;
    }

    private JdbcClient.StatementSpec bind(JdbcClient.StatementSpec sql, Criteria c) {
        return sql.param("person", PersonSearch.pattern(c.name())).param("department", c.department()).param("position", c.position())
                .param("skill", c.skillId()).param("level", c.minLevel()).param("certificate", c.certificate())
                .param("project", c.project()).param("technology", c.technology()).param("projectSkill", c.projectSkillId());
    }
}
