package com.skilldevelopment.dashboard;

import com.skilldevelopment.dashboard.DepartmentCompetencyService.DepartmentStats;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard")
public class CompetencyDashboardController {
    public record Count(String label, long count) { }
    private final JdbcClient db;

    private final DepartmentCompetencyService departmentCompetencies;

    public CompetencyDashboardController(JdbcClient db, DepartmentCompetencyService departmentCompetencies) {
        this.db = db;
        this.departmentCompetencies = departmentCompetencies;
    }

    @GetMapping("/competencies/departments")
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public List<DepartmentStats> departments(@AuthenticationPrincipal Jwt jwt) {
        return "HR".equals(jwt.getClaimAsString("role"))
                ? departmentCompetencies.summarizeAll()
                : departmentCompetencies.summarizeForManager(jwt.getSubject());
    }

    @GetMapping("/competencies")
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public List<Count> competencies(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("""
                WITH scope AS (
                    SELECT e.id FROM user_accounts e WHERE e.role='EMPLOYEE' AND
                    (:role='HR' OR EXISTS (
                        SELECT 1 FROM manager_employee_scope a JOIN user_accounts m ON m.id=a.manager_id
                        WHERE a.employee_id=e.id AND m.username=:actor
                    ))
                ), confirmed AS (
                    SELECT es.employee_id, es.skill_id, es.level, s.category
                    FROM employee_skills es JOIN scope e ON e.id=es.employee_id JOIN skills s ON s.id=es.skill_id
                ), progress AS (
                    SELECT r.id, COALESCE(AVG(s.progress),100) AS completion
                    FROM career_roadmaps r JOIN scope e ON e.id=r.employee_id
                    LEFT JOIN career_roadmap_steps s ON s.roadmap_id=r.id GROUP BY r.id
                ), gaps AS (
                    SELECT r.id, MAX(CASE WHEN req.required_level > COALESCE(c.level,0) THEN 1 ELSE 0 END) AS missing
                    FROM career_roadmaps r JOIN scope e ON e.id=r.employee_id
                    JOIN job_positions p ON p.id=r.position_id AND p.active
                    JOIN position_skill_requirements req ON req.position_id=r.position_id
                    LEFT JOIN confirmed c ON c.employee_id=r.employee_id AND c.skill_id=req.skill_id
                    GROUP BY r.id
                )
                SELECT 'employees' AS label, COUNT(*) AS total FROM scope
                UNION ALL SELECT 'confirmed', COUNT(*) FROM confirmed
                UNION ALL SELECT CONCAT('category:',category),COUNT(*) FROM confirmed GROUP BY category
                UNION ALL SELECT CONCAT('level:',level),COUNT(*) FROM confirmed GROUP BY level
                UNION ALL SELECT CONCAT('pending:',r.status),COUNT(*) FROM skill_update_requests r
                    JOIN scope e ON e.id=r.employee_id
                    WHERE r.status IN ('PENDING_MANAGER','APPROVED_MANAGER','EVIDENCE_MANAGER','EVIDENCE_HR') GROUP BY r.status
                UNION ALL SELECT IF(missing=1,'gap:missing','gap:met'),COUNT(*) FROM gaps GROUP BY missing
                UNION ALL SELECT 'roadmaps',COUNT(*) FROM progress
                UNION ALL SELECT 'roadmaps:complete',COUNT(*) FROM progress WHERE completion=100
                UNION ALL SELECT 'roadmaps:progress', COALESCE(ROUND(AVG(completion)),0) FROM progress
                """).param("role", jwt.getClaimAsString("role")).param("actor", jwt.getSubject())
                .query((row, index) -> new Count(row.getString("label"), row.getLong("total"))).list();
    }
}
