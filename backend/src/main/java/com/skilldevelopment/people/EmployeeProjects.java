package com.skilldevelopment.people;

import jakarta.validation.constraints.*;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmployeeProjects {
    public enum Status { ONGOING, COMPLETED, CANCELLED }
    public enum Source { SELF_REPORTED, STAFFING }
    public record Skill(long id, String name) { }
    public record Details(@NotBlank @Size(max = 150) String name,
                          @NotBlank @Size(max = 120) String projectRole,
                          @NotNull @PastOrPresent LocalDate startedOn, @PastOrPresent LocalDate endedOn,
                          @NotBlank @Size(max = 1000) String description,
                          @Size(max = 300) String technologies, @NotNull Status status,
                          @Size(max = 600) String outcome,
                          @NotNull @Size(max = 50) List<@NotNull @Positive Long> skillIds,
                          @PositiveOrZero Long version) { }
    public record Project(long id, String name, String projectRole, LocalDate startedOn, LocalDate endedOn,
                          String description, String technologies, Status status, String outcome,
                          long version, List<Skill> skills, Source source) { }

    private final JdbcClient db;
    private final JdbcTemplate jdbc;

    public EmployeeProjects(JdbcClient db, JdbcTemplate jdbc) {
        this.db = db;
        this.jdbc = jdbc;
    }

    public long employeeId(String username) {
        return db.sql("SELECT id FROM user_accounts WHERE username=:username AND role='EMPLOYEE' AND active")
                .param("username", username).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    @Transactional(readOnly = true)
    public List<Project> list(long employeeId) {
        return db.sql("""
                SELECT id,name,project_role,started_on,ended_on,description,technologies,status,outcome,version,
                       'SELF_REPORTED' AS source FROM employee_projects WHERE employee_id=:employee
                UNION ALL
                SELECT -assignment_id,project_name,role_name,started_on,ended_on,description,NULL,
                       'COMPLETED',NULL,0,'STAFFING' FROM staffing_project_history WHERE employee_id=:employee
                ORDER BY started_on DESC,id DESC
                """)
                .param("employee", employeeId).query((row, index) -> {
                    long id = row.getLong("id");
                    return new Project(id, row.getString("name"), row.getString("project_role"),
                            row.getObject("started_on", LocalDate.class), row.getObject("ended_on", LocalDate.class),
                            row.getString("description"), row.getString("technologies"),
                            Status.valueOf(row.getString("status")), row.getString("outcome"), row.getLong("version"), id > 0 ? skills(id) : List.of(),
                            Source.valueOf(row.getString("source")));
                }).list();
    }

    @Transactional
    public void create(String username, Details detail) {
        long employee = employeeId(username);
        validate(detail);
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement("""
                    INSERT INTO employee_projects(employee_id,name,project_role,started_on,ended_on,description,
                                                  technologies,status,outcome)
                    VALUES (?,?,?,?,?,?,?,?,?)
                    """, Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, employee);
            statement.setString(2, detail.name().strip());
            statement.setString(3, detail.projectRole().strip());
            statement.setObject(4, detail.startedOn());
            statement.setObject(5, detail.endedOn());
            statement.setString(6, detail.description().strip());
            statement.setString(7, detail.technologies());
            statement.setString(8, detail.status().name());
            statement.setString(9, detail.outcome());
            return statement;
        }, key);
        replaceSkills(Objects.requireNonNull(key.getKey()).longValue(), detail.skillIds());
    }

    @Transactional
    public void update(String username, long id, Details detail) {
        long employee = employeeId(username);
        checkVersion(employee, id, detail.version());
        validate(detail);
        jdbc.update("""
                UPDATE employee_projects
                SET name=?,project_role=?,started_on=?,ended_on=?,description=?,technologies=?,status=?,outcome=?,
                    version=version+1
                WHERE id=? AND employee_id=?
                """, detail.name().strip(), detail.projectRole().strip(), detail.startedOn(), detail.endedOn(),
                detail.description().strip(), detail.technologies(), detail.status().name(), detail.outcome(), id, employee);
        replaceSkills(id, detail.skillIds());
    }

    @Transactional
    public void delete(String username, long id, long version) {
        long employee = employeeId(username);
        checkVersion(employee, id, version);
        jdbc.update("DELETE FROM employee_projects WHERE id=? AND employee_id=?", id, employee);
    }

    private List<Skill> skills(long id) {
        return db.sql("""
                SELECT s.id,s.name FROM employee_project_skills ps JOIN skills s ON s.id=ps.skill_id
                WHERE ps.project_id=:id ORDER BY s.name,s.id
                """).param("id", id).query(Skill.class).list();
    }

    private void checkVersion(long employee, long id, Long version) {
        Long current = db.sql("""
                SELECT version FROM employee_projects WHERE id=:id AND employee_id=:employee FOR UPDATE
                """).param("id", id).param("employee", employee).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy dự án"));
        if (version == null) throw badRequest("Thiếu phiên bản dự án");
        if (!current.equals(version)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Dự án đã thay đổi. Hãy tải lại dữ liệu.");
        }
    }

    private void validate(Details detail) {
        LocalDate end = detail.endedOn();
        if ((end == null) != (detail.status() == Status.ONGOING)
                || (end != null && end.isBefore(detail.startedOn()))) {
            throw badRequest("Dự án đang thực hiện để trống ngày kết thúc. Dự án đã kết thúc cần ngày hợp lệ.");
        }
        if (new HashSet<>(detail.skillIds()).size() != detail.skillIds().size()) {
            throw badRequest("Kỹ năng dự án bị trùng");
        }
        if (!detail.skillIds().isEmpty() && db.sql("SELECT COUNT(*) FROM skills WHERE id IN (:ids)")
                .param("ids", detail.skillIds()).query(Integer.class).single() != detail.skillIds().size()) {
            throw badRequest("Danh mục không có một hoặc nhiều kỹ năng đã chọn");
        }
    }

    private void replaceSkills(long id, List<Long> skills) {
        jdbc.update("DELETE FROM employee_project_skills WHERE project_id=?", id);
        jdbc.batchUpdate("INSERT INTO employee_project_skills(project_id,skill_id) VALUES (?,?)",
                skills.stream().map(skill -> new Object[]{id, skill}).toList());
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
