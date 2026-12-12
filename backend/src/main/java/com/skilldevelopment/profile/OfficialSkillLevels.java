package com.skilldevelopment.profile;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class OfficialSkillLevels {
    public record Level(long employeeId, long skillId, int level) {}
    private final JdbcClient db;

    public OfficialSkillLevels(JdbcClient db) { this.db = db; }

    public List<Level> find(List<Long> employees, List<Long> skills) {
        if (employees.isEmpty() || skills.isEmpty()) return List.of();
        return db.sql("""
                SELECT employee_id,skill_id,level FROM employee_skills
                WHERE employee_id IN (:employees) AND skill_id IN (:skills)
                """).param("employees", employees).param("skills", skills).query(Level.class).list();
    }
}
