package com.skilldevelopment.dashboard;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class DepartmentCompetencyService {
    public record DepartmentStats(Long departmentId, String code, String name, Boolean active, long employees,
                                  long managers, long confirmedSkills, long employeesWithConfirmedSkills,
                                  long pendingManager, long pendingHr, long evidenceRequested, long gapsMissing, long gapsMet, long roadmaps,
                                  long completedRoadmaps, Integer averageProgress) { }

    private final JdbcClient db;

    public DepartmentCompetencyService(JdbcClient db) {
        this.db = db;
    }

    List<DepartmentStats> summarizeAll() {
        return summarizeForHr(null, null);
    }

    List<DepartmentStats> summarizeForManager(String username) {
        return summarize(false, username, null, null);
    }

    List<DepartmentStats> summarizeForHr(Long departmentId, Long positionId) {
        return summarize(true, "", departmentId, positionId);
    }

    private List<DepartmentStats> summarize(boolean allDepartments, String manager, Long departmentId, Long positionId) {
        return db.sql("""
                WITH assignment_scope AS (
                    SELECT s.employee_id, s.manager_id
                    FROM manager_employee_scope s JOIN user_accounts m ON m.id = s.manager_id
                    WHERE :allDepartments = 1 OR m.username = :manager
                ), employee_scope AS (
                    SELECT e.id, e.department_id
                    FROM user_accounts e
                    WHERE e.role = 'EMPLOYEE'
                      AND (:departmentId IS NULL OR COALESCE(e.department_id,0)=:departmentId)
                      AND (:positionId IS NULL OR EXISTS (
                          SELECT 1 FROM employee_current_positions cp
                          WHERE cp.employee_id=e.id AND cp.position_id=:positionId
                      ) OR EXISTS (
                          SELECT 1 FROM career_roadmaps r WHERE r.employee_id=e.id AND r.position_id=:positionId
                      ))
                      AND (:allDepartments = 1 OR EXISTS (
                          SELECT 1 FROM assignment_scope a WHERE a.employee_id = e.id
                      ))
                ), departments_in_scope AS (
                    SELECT d.id, d.code, d.name, d.active
                    FROM departments d
                    WHERE (:departmentId IS NULL OR d.id=:departmentId)
                      AND ((:allDepartments = 1 AND :positionId IS NULL) OR EXISTS (
                          SELECT 1 FROM employee_scope e WHERE e.department_id = d.id
                      ))
                    UNION ALL
                    SELECT NULL, NULL, NULL, NULL
                    WHERE EXISTS (SELECT 1 FROM employee_scope e WHERE e.department_id IS NULL)
                ), people AS (
                    SELECT e.department_id, COUNT(*) AS employees, COUNT(DISTINCT a.manager_id) AS managers
                    FROM employee_scope e LEFT JOIN assignment_scope a ON a.employee_id = e.id
                    GROUP BY e.department_id
                ), confirmed AS (
                    SELECT e.department_id, COUNT(*) AS skills, COUNT(DISTINCT e.id) AS employees_with_skills
                    FROM employee_scope e JOIN employee_skills es ON es.employee_id = e.id
                    GROUP BY e.department_id
                ), pending AS (
                    SELECT e.department_id, SUM(r.status = 'PENDING_MANAGER') AS manager_queue,
                           SUM(r.status = 'APPROVED_MANAGER') AS hr_queue,
                           SUM(r.status IN ('EVIDENCE_MANAGER', 'EVIDENCE_HR')) AS evidence_requested
                    FROM employee_scope e JOIN skill_update_requests r ON r.employee_id = e.id
                    WHERE r.status IN ('PENDING_MANAGER', 'APPROVED_MANAGER', 'EVIDENCE_MANAGER', 'EVIDENCE_HR')
                    GROUP BY e.department_id
                ), roadmap_progress AS (
                    SELECT e.department_id, r.id, COALESCE(AVG(s.progress), 100) AS completion
                    FROM employee_scope e JOIN career_roadmaps r ON r.employee_id = e.id
                    LEFT JOIN career_roadmap_steps s ON s.roadmap_id = r.id
                    WHERE (:positionId IS NULL OR r.position_id=:positionId)
                    GROUP BY e.department_id, r.id
                ), progress AS (
                    SELECT department_id, COUNT(*) AS roadmaps, SUM(completion = 100) AS completed,
                           ROUND(AVG(completion)) AS average_progress
                    FROM roadmap_progress GROUP BY department_id
                ), roadmap_gaps AS (
                    SELECT e.department_id, r.id,
                           MAX(req.required_level > COALESCE(es.level, 0)) AS missing
                    FROM employee_scope e JOIN career_roadmaps r ON r.employee_id = e.id
                    JOIN job_positions p ON p.id = r.position_id AND p.active
                    JOIN position_skill_requirements req ON req.position_id = p.id
                    LEFT JOIN employee_skills es ON es.employee_id = e.id AND es.skill_id = req.skill_id
                    WHERE (:positionId IS NULL OR r.position_id=:positionId)
                    GROUP BY e.department_id, r.id
                ), gaps AS (
                    SELECT department_id, SUM(missing = 1) AS gaps_missing, SUM(missing = 0) AS gaps_met
                    FROM roadmap_gaps GROUP BY department_id
                )
                SELECT d.id, d.code, d.name, d.active, people.employees, people.managers,
                       confirmed.skills, confirmed.employees_with_skills, pending.manager_queue, pending.hr_queue, pending.evidence_requested,
                       progress.roadmaps, progress.completed, progress.average_progress, gaps.gaps_missing, gaps.gaps_met
                FROM departments_in_scope d
                LEFT JOIN people ON people.department_id <=> d.id
                LEFT JOIN confirmed ON confirmed.department_id <=> d.id
                LEFT JOIN pending ON pending.department_id <=> d.id
                LEFT JOIN progress ON progress.department_id <=> d.id
                LEFT JOIN gaps ON gaps.department_id <=> d.id
                ORDER BY d.id IS NULL, d.code
                """).param("allDepartments", allDepartments ? 1 : 0).param("manager", manager)
                .param("departmentId", departmentId).param("positionId", positionId)
                .query((row, index) -> new DepartmentStats(row.getObject("id", Long.class), row.getString("code"),
                        row.getString("name"), row.getObject("active", Boolean.class), row.getLong("employees"),
                        row.getLong("managers"), row.getLong("skills"), row.getLong("employees_with_skills"),
                        row.getLong("manager_queue"), row.getLong("hr_queue"), row.getLong("evidence_requested"),
                        row.getLong("gaps_missing"),
                        row.getLong("gaps_met"), row.getLong("roadmaps"), row.getLong("completed"),
                        row.getObject("average_progress", Integer.class))).list();
    }
}
