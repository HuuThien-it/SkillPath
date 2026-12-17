package com.skilldevelopment.ai;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Shared read-only catalog query; caller owns the repeatable-read transaction. */
final class CareerCourseCatalog {
    private CareerCourseCatalog() { }
    static CareerCourseRecommendations.Recommendations recommend(JdbcClient db, CareerLearningPlan.Plan plan, String actor) {
        // Read only employee-visible active catalog rows. Same transaction as position analysis.
        // Window cap avoids transferring an unbounded catalog or querying each skill separately.
        List<CareerCourseRecommendations.Candidate> candidates = plan.skillPlans().isEmpty() ? List.of() : db.sql("""
            SELECT course_id,skill_id,target_level,title,resource_url FROM (
              SELECT c.id AS course_id,c.skill_id,c.target_level,c.title,c.resource_url,
                     ROW_NUMBER() OVER (PARTITION BY c.skill_id ORDER BY c.target_level,c.id) AS row_num
              FROM position_skill_requirements r
              JOIN skills s ON s.id=r.skill_id AND s.active=TRUE
              JOIN skill_courses c ON c.skill_id=s.id AND c.active=TRUE
              JOIN user_accounts e ON e.username=:actor AND e.active=TRUE AND e.role='EMPLOYEE'
              LEFT JOIN employee_skills es ON es.employee_id=e.id AND es.skill_id=s.id
              WHERE r.position_id=:position AND c.target_level>COALESCE(es.level,0)
                    AND c.target_level<=r.required_level
            ) ranked WHERE row_num<=:perSkill ORDER BY skill_id,target_level,course_id
            """).param("actor",actor).param("position",plan.readiness().insights().positionId())
                .param("perSkill",CareerCourseRecommendations.MAX_PER_SKILL)
                .query((r,i) -> new CareerCourseRecommendations.Candidate(r.getLong("course_id"),r.getLong("skill_id"),
                        r.getInt("target_level"),r.getString("title"),r.getString("resource_url"))).list();
        return CareerCourseRecommendations.match(plan,candidates);
    }
}
