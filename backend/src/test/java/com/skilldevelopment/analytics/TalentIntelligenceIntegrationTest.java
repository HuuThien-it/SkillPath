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

/** Exercises all four talent intelligence endpoints with real HTTP/JWT and isolated H2 fixtures. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:talent_intelligence_integration;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=local-talent-integration-test-only-not-for-deployment",
    "app.jwt.issuer=skillpath-talent-integration-test",
    "app.seed-admin=false", "app.notifications.enabled=false", "app.messaging.enabled=false",
    "app.messaging.workflow-email-enabled=false", "spring.rabbitmq.listener.simple.auto-startup=false",
    "skillpath.ai.enabled=false", "SKILLPATH_AI_CHAT_ENABLED=false", "GEMINI_API_KEY=",
    "SKILLPATH_AI_GROUNDED_DEMO_ENABLED=false"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TalentIntelligenceIntegrationTest {
    private static final String PASSWORD = "synthetic-qa-password";
    private static final String API = "/api/talent-analytics/training-needs";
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
        jdbc.execute("CREATE TABLE IF NOT EXISTS skill_courses (id BIGINT PRIMARY KEY, skill_id BIGINT NOT NULL, target_level INT NOT NULL, title VARCHAR(150) NOT NULL, resource_url VARCHAR(500), active BOOLEAN NOT NULL)");
        for(long id=981001;id<=981004;id++) jdbc.update("INSERT INTO skill_courses(id,skill_id,target_level,title,active) VALUES (?,?,?,?,?)",id,JAVA,4,"Synthetic course "+id,true);
        jdbc.update("INSERT INTO skill_courses(id,skill_id,target_level,title,active) VALUES (?,?,?,?,?)",981000L,JAVA,4,"Inactive course",false);
        jdbc.update("INSERT INTO skill_courses(id,skill_id,target_level,title,active) VALUES (?,?,?,?,?)",981005L,JAVA,3,"Wrong level",true);
        // A pending self-assessment must not increase official competency coverage.
        jdbc.update("INSERT INTO skill_update_requests(employee_id,skill_id,self_level,status,submitted_at,evidence_count_at_return) VALUES (?,?,?,?,CURRENT_TIMESTAMP,0)",employeeA.id(),JAVA,5,"PENDING_MANAGER");
    }

    private static final List<String> APIS = List.of("team-intelligence", "competency-gaps", "skill-shortages", "training-needs");
    private static String path(String endpoint) { return "/api/talent-analytics/" + endpoint; }
    private static Map<?,?> map(Map<?,?> source,String key) { return (Map<?,?>)source.get(key); }
    private static List<?> list(Map<?,?> source,String key) { return (List<?>)source.get(key); }
    private Map<?,?> report(String endpoint,Session actor,long dept) throws Exception {
        var response=get(path(endpoint)+"?departmentId="+dept,actor.token());
        var body=read(response);
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(number(body,"departmentId")).isEqualTo(dept);
        assertThat(response.body()).doesNotContain("employeeId", "username", "passwordHash", employeeA.username(), unassignedA.username(), employeeB.username());
        return body;
    }
    @Test void allEndpointsEnforceJwtAndRole() throws Exception {
        for(String endpoint:APIS) {
            assertThat(get(path(endpoint),null).statusCode()).isEqualTo(401);
            assertThat(get(path(endpoint),"invalid").statusCode()).isEqualTo(401);
            assertThat(get(path(endpoint),employeeA.token()).statusCode()).isEqualTo(403);
            assertThat(get(path(endpoint),locked.token()).statusCode()).isEqualTo(401);
        }
    }
    @Test void departmentOptionsAndFiltersStayWithinManagerScope() throws Exception {
        for(String endpoint:APIS) {
            var all=report(endpoint,managerA,-1);
            var options=list(all,"departmentOptions");
            assertThat(options).hasSize(1);
            assertThat(number((Map<?,?>)options.getFirst(),"id")).isEqualTo(A);
            assertThat(report(endpoint,managerA,A).get("departmentOptions")).isEqualTo(options);
            assertThat(get(path(endpoint)+"?departmentId="+B+"&role=HR&actor="+admin.id(),managerA.token()).statusCode()).isEqualTo(404);
            assertThat(get(path(endpoint)+"?departmentId=-2",hr.token()).statusCode()).isEqualTo(400);
        }
    }
    @Test void metricsAgreeAcrossEndpointsWithStableFixtures() throws Exception {
        for(var actor:List.of(admin,hr,managerA,managerB)) {
            var t=map(report("team-intelligence",actor,-1),"intelligence");
            var summary=map(t,"summary");
            var g=map(report("competency-gaps",actor,-1),"gaps");
            var s=map(report("skill-shortages",actor,-1),"shortages");
            var n=map(report("training-needs",actor,-1),"trainingNeeds");
            assertThat(number(g,"totalRequirements")).isEqualTo(number(summary,"requirements"));
            for(var result:List.of(g,s,n)) {
                assertThat(number(result,"totalUnmet")).isEqualTo(number(summary,"unmet"));
                assertThat(result.get("dataStatus")).isEqualTo(summary.get("dataStatus"));
                assertThat(number(result,"listedUnmet")+number(result,"unlistedUnmet")).isEqualTo(number(result,"totalUnmet"));
            }
            var shortages=list(s,"priorities"); var needs=list(n,"priorities");
            assertThat(needs).hasSize(shortages.size());
            for(int i=0;i<needs.size();i++) {
                var sr=(Map<?,?>)shortages.get(i);var nr=(Map<?,?>)needs.get(i);
                for(String field:List.of("skillId","skill","requiredLevel","demand","missing","holders","holderCountDeficit","signal"))
                    assertThat(nr.get(field)).isEqualTo(sr.get(field));
                assertThat(number(nr,"priority")).isEqualTo(i+1);
            }
        }
    }
    @Test void reassignmentAndRevocationApplyToEveryEndpoint() throws Exception {
        try {
            jdbc.update("UPDATE user_accounts SET department_id=? WHERE id=?",B,employeeA.id());
            for(String endpoint:APIS) {
                assertThat(list(report(endpoint,managerA,-1),"departmentOptions")).isEmpty();
                assertThat(get(path(endpoint)+"?departmentId="+A,managerA.token()).statusCode()).isEqualTo(404);
            }
        } finally { jdbc.update("UPDATE user_accounts SET department_id=? WHERE id=?",A,employeeA.id()); }
        var actor=login(UserRole.MANAGER,A);
        jdbc.update("UPDATE user_accounts SET session_version=session_version+1 WHERE id=?",actor.id());
        for(String endpoint:APIS) assertThat(get(path(endpoint),actor.token()).statusCode()).isEqualTo(401);
    }
    @Test void readsDoNotMutateBusinessRecordsAndCatalogChangesAreReflected() throws Exception {
        var skills=jdbc.queryForList("SELECT * FROM employee_skills ORDER BY employee_id,skill_id");
        var pending=jdbc.queryForList("SELECT * FROM skill_update_requests ORDER BY id");
        var courses=jdbc.queryForList("SELECT * FROM skill_courses ORDER BY id");
        var positions=jdbc.queryForList("SELECT * FROM employee_current_positions ORDER BY employee_id");
        for(String endpoint:APIS) assertThat(report(endpoint,hr,-1)).isEqualTo(report(endpoint,hr,-1));
        assertThat(jdbc.queryForList("SELECT * FROM employee_skills ORDER BY employee_id,skill_id")).isEqualTo(skills);
        assertThat(jdbc.queryForList("SELECT * FROM skill_update_requests ORDER BY id")).isEqualTo(pending);
        assertThat(jdbc.queryForList("SELECT * FROM skill_courses ORDER BY id")).isEqualTo(courses);
        assertThat(jdbc.queryForList("SELECT * FROM employee_current_positions ORDER BY employee_id")).isEqualTo(positions);
        jdbc.update("UPDATE skill_courses SET active=FALSE WHERE skill_id=? AND target_level=4",JAVA);
        try {
            var n=map(report("training-needs",hr,-1),"trainingNeeds");
            assertThat(number(n,"groupsWithoutCourses")).isEqualTo(1);
            assertThat(number(n,"totalUnmet")).isEqualTo(1);
        } finally { jdbc.update("UPDATE skill_courses SET active=TRUE WHERE id BETWEEN 981001 AND 981004"); }
    }
    @Test void authorizedSingletonIsNotAnonymous() throws Exception {
        // Intentional role-scoped disclosure: no claim of k-anonymity, even without employee IDs.
        var summary=map(map(report("team-intelligence",managerA,A),"intelligence"),"summary");
        assertThat(number(summary,"employees")).isEqualTo(1);
        assertThat(number(summary,"requirements")).isEqualTo(1);
        assertThat(number(summary,"unmet")).isEqualTo(1);
        var needs=map(report("training-needs",managerA,A),"trainingNeeds");
        assertThat(list(needs,"priorities")).hasSize(1);
        assertThat(number((Map<?,?>)list(needs,"priorities").getFirst(),"missing")).isEqualTo(1);
        assertThat(get(path("training-needs")+"?departmentId="+A,managerB.token()).statusCode()).isEqualTo(404);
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
    private static long number(Map<?,?> row,String key) { return ((Number)row.get(key)).longValue(); }
}
