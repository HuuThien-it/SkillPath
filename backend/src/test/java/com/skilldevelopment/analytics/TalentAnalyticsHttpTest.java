package com.skilldevelopment.analytics;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.auth.UserRole;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.assertThat;

/** Exercises the existing analytics endpoint with real HTTP/JWT and isolated H2 fixtures. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:talent_analytics_http;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=local-talent-analytics-test-only-not-for-deployment",
    "app.jwt.issuer=skillpath-talent-analytics-test",
    "app.seed-admin=false", "app.notifications.enabled=false", "app.messaging.enabled=false",
    "app.messaging.workflow-email-enabled=false", "spring.rabbitmq.listener.simple.auto-startup=false",
    "skillpath.ai.enabled=false", "SKILLPATH_AI_CHAT_ENABLED=false", "GEMINI_API_KEY=",
    "SKILLPATH_AI_GROUNDED_DEMO_ENABLED=false"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TalentAnalyticsHttpTest {
    private static final String PASSWORD = "synthetic-qa-password";
    private static final String API = "/api/talent-analytics";
    private static final long A = 980001, B = 980002, JAVA = 980011, POSITION = 980021;
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    @LocalServerPort int port;
    @Autowired UserAccountRepository accounts;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    record Session(long id, String username, String token) { }
    private Session admin, hr, managerA, managerB, employeeA, unassignedA, employeeB, noFramework, locked;

    @BeforeAll void createFixtures() throws Exception {
        jdbc.execute("CREATE TABLE IF NOT EXISTS departments (id BIGINT PRIMARY KEY, code VARCHAR(30) NOT NULL, name VARCHAR(120) NOT NULL, active BOOLEAN NOT NULL)");
        jdbc.update("INSERT INTO departments(id,code,name,active) VALUES (?,?,?,?)", A,"TA_A","Synthetic team A",true);
        jdbc.update("INSERT INTO departments(id,code,name,active) VALUES (?,?,?,?)", B,"TA_B","Synthetic team B",true);
        jdbc.execute("CREATE TABLE IF NOT EXISTS job_positions (id BIGINT PRIMARY KEY, name VARCHAR(120) NOT NULL, description VARCHAR(500), active BOOLEAN NOT NULL)");
        jdbc.execute("CREATE TABLE IF NOT EXISTS position_skill_requirements (position_id BIGINT NOT NULL, skill_id BIGINT NOT NULL, required_level INT NOT NULL, PRIMARY KEY(position_id,skill_id))");
        jdbc.execute("CREATE TABLE IF NOT EXISTS employee_current_positions (employee_id BIGINT PRIMARY KEY, position_id BIGINT NOT NULL)");
        jdbc.execute("CREATE TABLE IF NOT EXISTS training_enrollments (id BIGINT PRIMARY KEY, employee_id BIGINT NOT NULL, status VARCHAR(30) NOT NULL, assigned_at TIMESTAMP NOT NULL)");
        jdbc.execute("CREATE TABLE IF NOT EXISTS staffing_assignments (id BIGINT PRIMARY KEY, employee_id BIGINT NOT NULL, allocation INT NOT NULL, status VARCHAR(30) NOT NULL, starts_on DATE NOT NULL, ends_on DATE NOT NULL)");
        // Same eligibility predicate as db/16_admin_management.sql; H2 syntax for booleans.
        jdbc.execute("""
            CREATE VIEW IF NOT EXISTS manager_employee_scope AS
            SELECT a.employee_id, a.manager_id
            FROM employee_manager_assignments a
            JOIN user_accounts e ON e.id=a.employee_id AND e.active=TRUE AND e.role='EMPLOYEE'
            JOIN user_accounts m ON m.id=a.manager_id AND m.active=TRUE AND m.role='MANAGER'
            LEFT JOIN departments d ON d.id=e.department_id AND d.active=TRUE
            WHERE (e.department_id IS NULL AND m.department_id IS NULL)
               OR (d.id IS NOT NULL AND d.id=m.department_id)
            """);
        admin=login(UserRole.ADMIN,null); hr=login(UserRole.HR,null);
        managerA=login(UserRole.MANAGER,A); managerB=login(UserRole.MANAGER,B);
        employeeA=login(UserRole.EMPLOYEE,A); unassignedA=login(UserRole.EMPLOYEE,A);
        employeeB=login(UserRole.EMPLOYEE,B); noFramework=login(UserRole.EMPLOYEE,null);
        locked=login(UserRole.EMPLOYEE,A);
        assign(employeeA,managerA); assign(employeeB,managerB); assign(locked,managerA);
        jdbc.update("UPDATE user_accounts SET active=FALSE,session_version=session_version+1 WHERE id=?",locked.id());
        jdbc.update("INSERT INTO skills(id,code,name,category,active) VALUES (?,?,?,?,?)",JAVA,"TA_QA_JAVA","Synthetic Java","TECHNICAL",true);
        jdbc.update("INSERT INTO job_positions(id,name,description,active) VALUES (?,?,?,?)",POSITION,"Synthetic developer",null,true);
        jdbc.update("INSERT INTO position_skill_requirements(position_id,skill_id,required_level) VALUES (?,?,?)",POSITION,JAVA,4);
        for (var e : List.of(employeeA,unassignedA,employeeB,locked)) {
            jdbc.update("INSERT INTO employee_current_positions(employee_id,position_id) VALUES (?,?)",e.id(),POSITION);
            jdbc.update("INSERT INTO employee_skills(employee_id,skill_id,level,confirmed_at) VALUES (?,?,?,CURRENT_TIMESTAMP)",e.id(),JAVA,e==employeeA?2:4);
        }
        // A pending self-assessment must not increase official competency coverage.
        jdbc.update("INSERT INTO skill_update_requests(employee_id,skill_id,self_level,status,submitted_at,evidence_count_at_return) VALUES (?,?,?,?,CURRENT_TIMESTAMP,0)",employeeA.id(),JAVA,5,"PENDING_MANAGER");
    }

    @Test void missingInvalidAndEmployeeTokensRejected() throws Exception {
        assertThat(get(API,null).statusCode()).isEqualTo(401);
        assertThat(get(API,"not-a-valid-jwt").statusCode()).isEqualTo(401);
        assertThat(get(API,employeeA.token()).statusCode()).isEqualTo(403);
        assertThat(get(API,locked.token()).statusCode()).isEqualTo(401);
    }
    @Test void adminAndHrSeeActiveEmployeesOnly() throws Exception {
        for (var actor : List.of(admin,hr)) {
            var report=read(get(API,actor.token()));
            assertThat(total(report,"employees")).isEqualTo(4);
            assertThat(total(report,"employeesWithFramework")).isEqualTo(3);
            assertThat(total(report,"requirements")).isEqualTo(3);
            assertThat(total(report,"met")).isEqualTo(2);
        }
    }
    @Test void managerScopeExcludesUnassignedColleagueAndOtherTeam() throws Exception {
        var a=read(get(API,managerA.token())); var b=read(get(API,managerB.token()));
        assertThat(total(a,"employees")).isEqualTo(1);
        assertThat(total(a,"met")).isZero();
        assertThat(total(b,"employees")).isEqualTo(1);
        assertThat(total(b,"met")).isEqualTo(1);
        assertThat(rows(a,"departmentOptions")).hasSize(1);
        assertThat(rows(b,"departmentOptions")).hasSize(1);
        assertThat(number(rows(a,"departmentOptions").getFirst(),"id")).isEqualTo(A);
        assertThat(number(rows(b,"departmentOptions").getFirst(),"id")).isEqualTo(B);
    }
    @Test void departmentFilterAndForgedActorCannotExpandScope() throws Exception {
        assertThat(get(API+"?departmentId="+B,managerA.token()).statusCode()).isEqualTo(404);
        assertThat(total(read(get(API+"?departmentId="+A+"&actor="+admin.id()+"&role=HR",managerA.token())),"employees")).isEqualTo(1);
        assertThat(total(read(get(API+"?departmentId="+A,hr.token())),"employees")).isEqualTo(2);
        assertThat(get(API+"?departmentId=-2",hr.token()).statusCode()).isEqualTo(400);
        assertThat(get(API+"?from=2026-01-02&to=2026-01-01",hr.token()).statusCode()).isEqualTo(400);
    }
    @Test void currentCoverageIgnoresPendingAssessmentAndUsesScopedHolders() throws Exception {
        var report=read(get(API,managerA.token()));
        var gaps=rows(report,"gaps");
        assertThat(gaps).hasSize(1);
        var gap=gaps.getFirst();
        assertThat(number(gap,"skillId")).isEqualTo(JAVA);
        assertThat(number(gap,"requiredLevel")).isEqualTo(4);
        assertThat(number(gap,"demand")).isEqualTo(1);
        assertThat(number(gap,"missing")).isEqualTo(1);
        assertThat(number(gap,"holders")).isZero();
    }
    @Test void movingEmployeeRevokesManagerScopeWithoutChangingJwt() throws Exception {
        try {
            jdbc.update("UPDATE user_accounts SET department_id=? WHERE id=?",B,employeeA.id());
            var report=read(get(API,managerA.token()));
            assertThat(rows(report,"departmentOptions")).isEmpty();
            assertThat(rows(report,"departments")).isEmpty();
            assertThat(rows(report,"gaps")).isEmpty();
            assertThat(get(API+"?departmentId="+A,managerA.token()).statusCode()).isEqualTo(404);
        } finally {
            jdbc.update("UPDATE user_accounts SET department_id=? WHERE id=?",A,employeeA.id());
        }
    }
    @Test void revokedJwtRejected() throws Exception {
        var actor=login(UserRole.MANAGER,A);
        jdbc.update("UPDATE user_accounts SET session_version=session_version+1 WHERE id=?",actor.id());
        assertThat(get(API,actor.token()).statusCode()).isEqualTo(401);
    }
    @Test void aggregateResponseNoStoreAndRepeatedReadDoesNotMutate() throws Exception {
        var before=jdbc.queryForList("SELECT * FROM employee_skills ORDER BY employee_id,skill_id");
        var pending=jdbc.queryForList("SELECT * FROM skill_update_requests ORDER BY id");
        var first=get(API,hr.token());
        assertThat(first.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(first.body()).doesNotContain("employeeId","username","passwordHash",employeeA.username(),unassignedA.username());
        assertThat(read(get(API,hr.token()))).isEqualTo(read(first));
        assertThat(jdbc.queryForList("SELECT * FROM employee_skills ORDER BY employee_id,skill_id")).isEqualTo(before);
        assertThat(jdbc.queryForList("SELECT * FROM skill_update_requests ORDER BY id")).isEqualTo(pending);
    }
    private void assign(Session e,Session m) {
        jdbc.update("INSERT INTO employee_manager_assignments(employee_id,manager_id,assigned_by,assigned_at) VALUES (?,?,?,CURRENT_TIMESTAMP)",e.id(),m.id(),admin.id());
    }
    private Session login(UserRole role,Long department) throws Exception {
        String username="ta_"+UUID.randomUUID().toString().replace("-","");
        var account=new UserAccount(username,encoder.encode(PASSWORD),"Synthetic QA",role);
        if(department!=null) account.moveToDepartment(department);
        account=accounts.saveAndFlush(account);
        var response=client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/auth/login"))
            .timeout(Duration.ofSeconds(15)).header("Content-Type","application/json")
            .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(Map.of("username",username,"password",PASSWORD)))).build(),HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        var body=JSON.readValue(response.body(),Map.class);
        assertThat(body.get("token")).isInstanceOf(String.class);
        return new Session(account.getId(),username,(String)body.get("token"));
    }
    private HttpResponse<String> get(String path,String token) throws Exception {
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).timeout(Duration.ofSeconds(15));
        if(token!=null) builder.header("Authorization","Bearer "+token);
        return client.send(builder.GET().build(),HttpResponse.BodyHandlers.ofString());
    }
    private Map<?,?> read(HttpResponse<String> r) throws Exception {
        assertThat(r.statusCode()).as("analytics HTTP status").isEqualTo(200);
        return JSON.readValue(r.body(),Map.class);
    }
    private static List<Map<?,?>> rows(Map<?,?> report,String key) {
        return ((List<?>)report.get(key)).stream().map(x -> (Map<?,?>)x).collect(java.util.stream.Collectors.toList());
    }
    private static long number(Map<?,?> row,String key) { return ((Number)row.get(key)).longValue(); }
    private static long total(Map<?,?> report,String key) { return rows(report,"departments").stream().mapToLong(r->number(r,key)).sum(); }
}
