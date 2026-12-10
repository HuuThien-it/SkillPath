package com.skilldevelopment.people;

import com.skilldevelopment.people.PeopleSearchService.Match;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PeopleSearchRepository {
    record Query(String username, String role, long skillId, int minLevel, String certificate) { }

    private static final String FILTER = """
            FROM employee_skills es
            JOIN user_accounts e ON e.id=es.employee_id AND e.role='EMPLOYEE' AND e.active=TRUE
            JOIN skills s ON s.id=es.skill_id AND s.active=TRUE
            WHERE es.skill_id=:skill AND es.level>=:level
              AND (:role='HR' OR (:role='MANAGER' AND EXISTS (
                  SELECT 1 FROM employee_manager_assignments a JOIN user_accounts m ON m.id=a.manager_id
                  WHERE a.employee_id=e.id AND m.username=:username)))
              AND (:certificate='' OR EXISTS (
                  SELECT 1 FROM skill_evidence f
                  WHERE f.employee_id=e.id AND f.skill_id=es.skill_id
                    AND (LOCATE(:certificate,f.title)>0 OR LOCATE(:certificate,f.issuer)>0)))
            """;
    private final JdbcClient db;

    public PeopleSearchRepository(JdbcClient db) { this.db = db; }

    List<Match> find(Query query, long offset, int size) {
        return bind("SELECT e.id,e.full_name,s.name AS skill_name,es.level " + FILTER
                + " ORDER BY es.level DESC,e.id ASC LIMIT :size OFFSET :offset", query)
                .param("size", size).param("offset", offset)
                .query((r, i) -> new Match(r.getLong("id"), r.getString("full_name"), r.getString("skill_name"),
                        r.getInt("level"), !query.certificate().isEmpty())).list();
    }

    long count(Query query) {
        return bind("SELECT COUNT(*) " + FILTER, query).query(Long.class).single();
    }

    private JdbcClient.StatementSpec bind(String sql, Query q) {
        return db.sql(sql).param("username", q.username()).param("role", q.role()).param("skill", q.skillId())
                .param("level", q.minLevel()).param("certificate", q.certificate());
    }
}
