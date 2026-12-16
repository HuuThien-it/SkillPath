package com.skilldevelopment.analytics;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Read-only analytics: no individual employee rows or inferred historic skill levels. */
@RestController
@RequestMapping("/api/talent-analytics")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER')")
public class TalentAnalyticsController {
    private final JdbcClient db;
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public TalentAnalyticsController(JdbcClient db) { this.db = db; }

    private record Actor(long id, String role) { }
    public record DepartmentOption(long id, String name) { }
    public record Department(long id, String name, long employees, long employeesWithFramework,
            long requirements, long met, long trainingAssigned, long trainingCompleted,
            long trainingCancelled, long trainingPendingRecognition, long trainingRecognized,
            long unallocated, long partiallyAllocated, long fullyAllocated, long allocation) { }
    public record Gap(long skillId, String skill, int requiredLevel, long demand, long missing, long holders) { }
    public record Report(LocalDate asOf, LocalDate from, LocalDate to, long departmentId,
            List<DepartmentOption> departmentOptions, List<Department> departments, List<Gap> gaps) { }

    private static final String BASE = """
        WITH employee_scope AS (
            SELECT e.id, COALESCE(e.department_id,0) AS department_id,
                   COALESCE(d.name,'Chưa có phòng ban') AS department_name
            FROM user_accounts e LEFT JOIN departments d ON d.id=e.department_id
            WHERE e.active AND e.role='EMPLOYEE'
              AND (:role IN ('ADMIN','HR') OR EXISTS (
                   SELECT 1 FROM manager_employee_scope m WHERE m.employee_id=e.id AND m.manager_id=:actor))
        ), selected_people AS (
            SELECT * FROM employee_scope WHERE (:department=-1 OR department_id=:department)
        ), requirements AS (
            SELECT e.id AS employee_id,e.department_id,r.skill_id,r.required_level,
                   COALESCE(es.level,0) AS actual_level
            FROM selected_people e JOIN employee_current_positions cp ON cp.employee_id=e.id
            JOIN job_positions p ON p.id=cp.position_id AND p.active
            JOIN position_skill_requirements r ON r.position_id=p.id
            LEFT JOIN employee_skills es ON es.employee_id=e.id AND es.skill_id=r.skill_id
        )
        """;
    private static final String DEPARTMENTS = BASE + """
        , people AS (
            SELECT department_id,MAX(department_name) AS department_name,COUNT(*) AS employees
            FROM selected_people GROUP BY department_id
        ), competency AS (
            SELECT department_id,COUNT(DISTINCT employee_id) AS employees_with_framework,
                   COUNT(*) AS requirements, SUM(actual_level>=required_level) AS met
            FROM requirements GROUP BY department_id
        ), learning AS (
            SELECT e.department_id,COUNT(*) AS training_assigned,
                   SUM(t.status='COMPLETED') AS training_completed,
                   SUM(t.status='CANCELLED') AS training_cancelled,
                   SUM(t.status='COMPLETED' AND r.status IN ('APPROVED_MANAGER','EVIDENCE_HR','PENDING_MANAGER','EVIDENCE_MANAGER')) AS training_pending_recognition,
                   SUM(t.status='COMPLETED' AND r.status='CONFIRMED_HR') AS training_recognized
            FROM selected_people e JOIN training_enrollments t ON t.employee_id=e.id
            LEFT JOIN skill_update_requests r ON r.training_enrollment_id=t.id
            WHERE t.assigned_at>=:fromDate AND t.assigned_at<:untilDate GROUP BY e.department_id
        ), daily_load AS (
            SELECT e.id,e.department_id,COALESCE(SUM(a.allocation),0) AS allocation
            FROM selected_people e LEFT JOIN staffing_assignments a ON a.employee_id=e.id
                AND a.status='ACTIVE' AND a.starts_on<=:today AND a.ends_on>=:today
            GROUP BY e.id,e.department_id
        ), capacity AS (
            SELECT department_id,SUM(allocation=0) AS unallocated,
                   SUM(allocation>0 AND allocation<100) AS partially_allocated,
                   SUM(allocation>=100) AS fully_allocated,SUM(allocation) AS allocation
            FROM daily_load GROUP BY department_id
        )
        SELECT p.department_id AS id,p.department_name AS name,p.employees,
               COALESCE(c.employees_with_framework,0) AS employees_with_framework,
               COALESCE(c.requirements,0) AS requirements,COALESCE(c.met,0) AS met,
               COALESCE(l.training_assigned,0) AS training_assigned,
               COALESCE(l.training_completed,0) AS training_completed,
               COALESCE(l.training_cancelled,0) AS training_cancelled,
               COALESCE(l.training_pending_recognition,0) AS training_pending_recognition,
               COALESCE(l.training_recognized,0) AS training_recognized,
               a.unallocated,a.partially_allocated,a.fully_allocated,a.allocation
        FROM people p LEFT JOIN competency c ON c.department_id=p.department_id
        LEFT JOIN learning l ON l.department_id=p.department_id
        JOIN capacity a ON a.department_id=p.department_id
        ORDER BY p.department_id=0,p.department_name,p.department_id
        """;
    private static final String GAPS = BASE + """
        , demand AS (
            SELECT skill_id,required_level,COUNT(*) AS demand,SUM(actual_level<required_level) AS missing
            FROM requirements GROUP BY skill_id,required_level
        ), holders AS (
            SELECT g.skill_id,g.required_level,COUNT(*) AS holders
            FROM demand g JOIN employee_skills es ON es.skill_id=g.skill_id AND es.level>=g.required_level
            JOIN selected_people e ON e.id=es.employee_id
            GROUP BY g.skill_id,g.required_level
        )
        SELECT g.skill_id,s.name AS skill,g.required_level,g.demand,g.missing,COALESCE(h.holders,0) AS holders
        FROM demand g JOIN skills s ON s.id=g.skill_id
        LEFT JOIN holders h ON h.skill_id=g.skill_id AND h.required_level=g.required_level
        WHERE g.missing>0 OR COALESCE(h.holders,0)<=1
        ORDER BY g.missing DESC,COALESCE(h.holders,0),g.skill_id,g.required_level DESC LIMIT 20
        """;

    @GetMapping
    @Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
    public ResponseEntity<Report> report(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="-1") long departmentId,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate today=LocalDate.now(BUSINESS_ZONE);
        LocalDate end=to==null?today:to;
        if (end.isBefore(LocalDate.of(1900,1,1))) throw bad("Ngày không hợp lệ.");
        LocalDate start=from==null?end.minusDays(89):from;
        validateDates(start,end,today);
        if (departmentId < -1) throw bad("Phòng ban không hợp lệ.");
        Actor actor=db.sql("SELECT id,role FROM user_accounts WHERE username=:username AND active AND role IN ('ADMIN','HR','MANAGER')")
                .param("username",jwt.getSubject()).query(Actor.class).optional()
                .orElseThrow(()->new ResponseStatusException(HttpStatus.FORBIDDEN));
        List<DepartmentOption> options=scoped(BASE+" SELECT DISTINCT department_id AS id,department_name AS name FROM employee_scope ORDER BY name,id",actor,-1)
                .query(DepartmentOption.class).list();
        if (departmentId!=-1 && options.stream().noneMatch(x->x.id()==departmentId))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Phòng ban không thuộc phạm vi báo cáo.");
        var departments=scoped(DEPARTMENTS,actor,departmentId)
                .param("fromDate",start.atStartOfDay()).param("untilDate",end.plusDays(1).atStartOfDay())
                .param("today",today).query(Department.class).list();
        var gaps=scoped(GAPS,actor,departmentId).query(Gap.class).list();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Report(today,start,end,departmentId,options,departments,gaps));
    }
    static void validateDates(LocalDate from,LocalDate to,LocalDate today) {
        if (from.isBefore(LocalDate.of(1900,1,1)) || from.isAfter(to) || to.isAfter(today) || ChronoUnit.DAYS.between(from,to)>365)
            throw bad("Khoảng thời gian tối đa 366 ngày, không vượt ngày hiện tại.");
    }
    private JdbcClient.StatementSpec scoped(String sql,Actor actor,long department) {
        return db.sql(sql).param("actor",actor.id()).param("role",actor.role()).param("department",department);
    }
    private static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
}
