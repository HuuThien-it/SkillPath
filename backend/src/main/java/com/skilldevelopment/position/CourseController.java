package com.skilldevelopment.position;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class CourseController {
    public record Course(long id, long skillId, int targetLevel, String title, String resourceUrl, boolean active) { }
    public record CourseInput(@NotNull @Positive Long skillId, @NotNull @Min(1) @Max(5) Integer targetLevel,
            @NotBlank @Size(max=150) String title, @Size(max=500) String resourceUrl, @NotNull Boolean active) { }
    public record PositionInput(@NotNull @Positive Long positionId) { }
    public record EmployeePosition(long id, String name, Long positionId) { }
    public record Suggestion(long stepId, String skill, int targetLevel, long courseId, String title,
                             String resourceUrl, String reason) { }

    private final JdbcClient db;
    private final RoadmapService roadmaps;
    private final PositionService positions;
    public CourseController(JdbcClient db, RoadmapService roadmaps, PositionService positions) {
        this.db = db;
        this.roadmaps = roadmaps;
        this.positions = positions;
    }

    @GetMapping("/courses")
    @PreAuthorize("hasRole('HR')")
    public List<Course> courses() {
        return db.sql("SELECT * FROM skill_courses ORDER BY title,id").query((r,i) -> new Course(
                r.getLong("id"), r.getLong("skill_id"), r.getInt("target_level"), r.getString("title"),
                r.getString("resource_url"), r.getBoolean("active"))).list();
    }

    @PostMapping("/courses")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('HR')")
    public void create(@Valid @RequestBody CourseInput course) { save(null, course); }

    @PutMapping("/courses/{id}")
    @PreAuthorize("hasRole('HR')")
    public void update(@PathVariable long id, @Valid @RequestBody CourseInput course) { save(id, course); }

    private void save(Long id, CourseInput course) {
        String url = course.resourceUrl() == null ? null : course.resourceUrl().strip();
        if (url != null && !url.isEmpty()) {
            try {
                URI uri = URI.create(url);
                if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null) {
                    throw new IllegalArgumentException();
                }
            } catch (IllegalArgumentException error) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "URL tài liệu phải dùng HTTPS");
            }
        } else { url = null; }

        String sql = id == null
                ? "INSERT INTO skill_courses(skill_id,target_level,title,resource_url,active) VALUES (:skill,:level,:title,:url,:active)"
                : "UPDATE skill_courses SET skill_id=:skill,target_level=:level,title=:title,resource_url=:url,active=:active WHERE id=:id";
        var statement = db.sql(sql).param("skill",course.skillId()).param("level",course.targetLevel())
                .param("title",course.title().strip()).param("url",url).param("active",course.active());
        if (id != null) statement.param("id",id);
        if (statement.update() == 0 && id != null
                && db.sql("SELECT id FROM skill_courses WHERE id=:id").param("id",id).query(Long.class).optional().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    @GetMapping("/employee-positions")
    @PreAuthorize("hasRole('HR')")
    public List<EmployeePosition> employeePositions() {
        return db.sql("""
                SELECT u.id,u.full_name,p.position_id FROM user_accounts u
                LEFT JOIN employee_current_positions p ON p.employee_id=u.id
                WHERE u.role='EMPLOYEE' ORDER BY u.full_name,u.id
                """).query((r,i) -> new EmployeePosition(r.getLong("id"),r.getString("full_name"),
                        r.getObject("position_id",Long.class))).list();
    }

    @PutMapping("/employee-positions/{employee}")
    @PreAuthorize("hasRole('HR')")
    public void assign(@PathVariable long employee, @Valid @RequestBody PositionInput input) {
        int updated = db.sql("""
                INSERT INTO employee_current_positions(employee_id,position_id)
                SELECT u.id,p.id FROM user_accounts u JOIN job_positions p ON p.id=:position AND p.active
                WHERE u.id=:employee AND u.role='EMPLOYEE'
                ON DUPLICATE KEY UPDATE position_id=p.id
                """).param("employee",employee).param("position",input.positionId()).update();
        if (updated == 0 && db.sql("""
                SELECT p.employee_id FROM employee_current_positions p JOIN job_positions j ON j.id=p.position_id AND j.active
                WHERE p.employee_id=:employee AND p.position_id=:position
                """).param("employee",employee).param("position",input.positionId()).query(Long.class).optional().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    @GetMapping("/employee-positions/me")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public EmployeePosition mine(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("""
                SELECT e.id,p.id AS position_id,p.name FROM user_accounts e
                LEFT JOIN employee_current_positions a ON a.employee_id=e.id
                LEFT JOIN job_positions p ON p.id=a.position_id WHERE e.username=:actor
                """).param("actor",jwt.getSubject()).query((r,i)->new EmployeePosition(
                r.getLong("id"),r.getString("name"),r.getObject("position_id",Long.class))).single();
    }

    @GetMapping("/positions/{id}/gap/courses")
    @PreAuthorize("hasRole('EMPLOYEE')")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public List<Suggestion> gapCourses(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        var analysis = positions.analyze(id, jwt.getSubject());
        return db.sql("""
                SELECT s.id,s.name,r.required_level,COALESCE(es.level,0) AS confirmed,
                       c.id AS course_id,c.title,c.resource_url
                FROM position_skill_requirements r JOIN skills s ON s.id=r.skill_id
                JOIN skill_courses c ON c.skill_id=s.id AND c.active AND c.target_level=r.required_level
                JOIN user_accounts e ON e.username=:employee
                LEFT JOIN employee_skills es ON es.employee_id=e.id AND es.skill_id=s.id
                WHERE r.position_id=:position AND COALESCE(es.level,0)<r.required_level
                ORDER BY s.name,s.id,c.title,c.id
                """).param("employee", jwt.getSubject()).param("position", analysis.position().id())
                .query((row, i) -> new Suggestion(row.getLong("id"), row.getString("name"), row.getInt("required_level"),
                        row.getLong("course_id"), row.getString("title"), row.getString("resource_url"),
                        "Cấp chính thức " + row.getInt("confirmed") + "/5. Khóa học hướng đến cấp "
                                + row.getInt("required_level") + "/5 theo yêu cầu vị trí.")).list();
    }

    @GetMapping("/roadmaps/{id}/courses")
    @PreAuthorize("hasAnyRole('EMPLOYEE','MANAGER')")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public List<Suggestion> suggestions(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        roadmaps.get(id, jwt.getSubject(), jwt.getClaimAsString("role"));
        return db.sql("""
                SELECT s.id,s.skill_name,s.baseline_level,s.target_level,c.id AS course_id,c.title,c.resource_url
                FROM career_roadmap_steps s JOIN skill_courses c
                    ON c.skill_id=s.skill_id AND c.target_level=s.target_level AND c.active
                WHERE s.roadmap_id=:id ORDER BY s.id,c.title,c.id
                """).param("id",id).query((r,i)->new Suggestion(r.getLong("id"),r.getString("skill_name"),
                r.getInt("target_level"),r.getLong("course_id"),r.getString("title"),r.getString("resource_url"),
                "Cấp đã xác nhận khi tạo lộ trình: " + r.getInt("baseline_level") + "/5. Khóa học hướng đến cấp "
                        + r.getInt("target_level") + "/5 của mục tiêu.")).list();
    }
}
