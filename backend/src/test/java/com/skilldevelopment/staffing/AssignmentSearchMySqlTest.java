package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;
import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

@EnabledIfEnvironmentVariable(named = "SKILLPATH_SEARCH_QA_SCHEMA", matches = "skillpath_v(321|33)_[a-z0-9_]+_qa_[0-9]+")
class AssignmentSearchMySqlTest {
    @Test
    void matchesVietnameseAndLiteralSearchBeforePaginationWithinScope() throws Exception {
        String schema = System.getenv("SKILLPATH_SEARCH_QA_SCHEMA");
        String port = System.getenv().getOrDefault("SKILLPATH_QA_MYSQL_PORT", "3306");
        String url = "jdbc:mysql://127.0.0.1:" + port + "/" + schema + "?characterEncoding=UTF-8";
        try (var connection = DriverManager.getConnection(url, System.getenv("DB_USERNAME"), System.getenv("DB_PASSWORD"))) {
            connection.setAutoCommit(false);
            try {
                var source = new SingleConnectionDataSource(connection, true);
                var jdbc = new JdbcTemplate(source);
                var repo = new StaffingRepository(JdbcClient.create(jdbc));
                String prefix = UUID.randomUUID().toString().substring(0, 8);
                long hr = account(jdbc, prefix + "_hr", "HR QA", "HR");
                long manager = account(jdbc, prefix + "_manager", "Manager QA", "MANAGER");
                long quyen = account(jdbc, prefix + "_needle", "Nguyễn Thị Quyên", "EMPLOYEE");
                long quoc = account(jdbc, prefix + "_x", "Đặng Quốc", "EMPLOYEE");
                long literal = account(jdbc, prefix + "_x2", "Tỷ lệ 50%_ O'Neil", "EMPLOYEE");
                jdbc.update("""
                        INSERT INTO employee_manager_assignments(employee_id,manager_id,assigned_by,assigned_at)
                        VALUES (?,?,?,NOW(6))
                        """, quyen, manager, hr);
                jdbc.update("""
                        INSERT INTO staffing_projects(code,name,description,starts_on,ends_on,published,status)
                        VALUES (?,?,'','2027-01-01','2027-01-31',1,'OPEN')
                        """, prefix, prefix);
                long project = jdbc.queryForObject("SELECT id FROM staffing_projects WHERE code=?", Long.class, prefix);
                jdbc.update("""
                        INSERT INTO staffing_roles(project_id,name,description,seats,starts_on,ends_on,recruiting)
                        VALUES (?,'Developer','',5,'2027-01-01','2027-01-31',TRUE),
                               (?,'Reviewer','',5,'2027-01-01','2027-01-31',TRUE)
                        """, project, project);
                long role = role(jdbc, project, "Developer");
                long reviewer = role(jdbc, project, "Reviewer");
                assignment(jdbc, role, quyen, hr, 30);
                assignment(jdbc, role, quoc, hr, 40);
                assignment(jdbc, role, literal, hr, 50);
                assignment(jdbc, reviewer, quyen, hr, 45);
                var hrActor = new Actor(hr, PortalRole.HR);
                var managerActor = new Actor(manager, PortalRole.MANAGER);

                var first = repo.assignments(hrActor, project, new Paging(0, 1), search("Q", role));
                var second = repo.assignments(hrActor, project, new Paging(1, 1), search("q", role));
                assertThat(first.total()).isEqualTo(2);
                assertThat(first.items()).extracting(Assignment::employeeId).containsExactly(quoc);
                assertThat(second.items()).extracting(Assignment::employeeId).containsExactly(quyen);
                for (String term : new String[]{"Quyên", "quyen", "QUYÊN", "Nguyen", "needle"}) {
                    assertThat(repo.assignments(hrActor, project, new Paging(0, 10), search(term, role)).items())
                            .extracting(Assignment::employeeId).containsExactly(quyen);
                }
                for (String term : new String[]{"dang", "Đặng"}) {
                    assertThat(repo.assignments(hrActor, project, new Paging(0, 10), search(term, role)).items())
                            .extracting(Assignment::employeeId).containsExactly(quoc);
                }
                for (String term : new String[]{"%", "%_", "'"}) {
                    assertThat(repo.assignments(hrActor, project, new Paging(0, 10), search(term, role)).items())
                            .extracting(Assignment::employeeId).containsExactly(literal);
                }
                assertThat(repo.assignments(managerActor, project, new Paging(0, 10), search("dang", role)).total())
                        .isZero();
                assertThat(repo.assignments(managerActor, project, new Paging(0, 10), search("Q", role)).total())
                        .isEqualTo(1);
                assertThat(repo.assignmentFilterOptions(managerActor).roles())
                        .extracting(AssignmentRoleOption::id).containsExactly(role, reviewer);
                var workload = new AssignmentFilters(null, null, project, null, role, AssignmentStatus.ACTIVE,
                        LocalDate.of(2027, 1, 31), LocalDate.of(2027, 2, 1), 30, 50,
                        LocalDate.of(2027, 1, 31), 75, 75);
                assertThat(repo.assignments(hrActor, null, new Paging(0, 10), workload).items())
                        .extracting(Assignment::employeeId).containsExactly(quyen);
            } finally {
                connection.rollback();
            }
        }
    }

    private static AssignmentFilters search(String employee, long role) {
        return new AssignmentFilters(employee, null, null, null, role, null, null, null, null, null, null, null, null);
    }

    private static long account(JdbcTemplate jdbc, String username, String name, String role) {
        jdbc.update("INSERT INTO user_accounts(username,password_hash,full_name,role) VALUES (?,'unused',?,?)",
                username, name, role);
        return jdbc.queryForObject("SELECT id FROM user_accounts WHERE username=?", Long.class, username);
    }

    private static long role(JdbcTemplate jdbc, long project, String name) {
        return jdbc.queryForObject("SELECT id FROM staffing_roles WHERE project_id=? AND name=?", Long.class, project, name);
    }

    private static void assignment(JdbcTemplate jdbc, long role, long employee, long hr, int allocation) {
        jdbc.update("""
                INSERT INTO staffing_assignments(role_id,employee_id,starts_on,ends_on,allocation,status,assigned_by)
                VALUES (?,?,'2027-01-01','2027-01-31',?,'ACTIVE',?)
                """, role, employee, allocation, hr);
    }
}
