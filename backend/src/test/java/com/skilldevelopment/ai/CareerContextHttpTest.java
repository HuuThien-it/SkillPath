package com.skilldevelopment.ai;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.auth.UserRole;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.TestInstance;

/** Real HTTP/JWT and H2; no external provider calls. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:career_context_http;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=local-career-context-test-only-not-for-deployment",
    "app.jwt.issuer=skillpath-career-context-test",
    "app.seed-admin=false", "app.notifications.enabled=false", "app.messaging.enabled=false",
    "app.messaging.workflow-email-enabled=false", "spring.rabbitmq.listener.simple.auto-startup=false",
    "skillpath.ai.enabled=false", "SKILLPATH_AI_CHAT_ENABLED=false", "GEMINI_API_KEY=", "SKILLPATH_AI_GROUNDED_DEMO_ENABLED=false"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CareerContextHttpTest {
    private static final String PASSWORD = "qa-test-password";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    @LocalServerPort int port;
    @Autowired UserAccountRepository accounts;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean GeminiCopilotService gemini;
    record Session(long id, String token) { }

    private static final long ACTIVE = 900001, INACTIVE = 900002, EMPTY = 900003;
    private static final long JAVA = 900011, SQL = 900012;

    @BeforeAll void createFixtures() {
        // The position tables are JDBC-managed; Hibernate supplies the mapped account/skill tables.
        jdbc.execute("CREATE TABLE IF NOT EXISTS job_positions (id BIGINT PRIMARY KEY, name VARCHAR(120) NOT NULL, description VARCHAR(500), active BOOLEAN NOT NULL)");
        jdbc.execute("CREATE TABLE IF NOT EXISTS position_skill_requirements (position_id BIGINT NOT NULL, skill_id BIGINT NOT NULL, required_level INT NOT NULL, PRIMARY KEY(position_id,skill_id))");
        jdbc.update("INSERT INTO job_positions(id,name,description,active) VALUES (?,?,?,?)", ACTIVE,"Synthetic Developer","not-in-context",true);
        jdbc.update("INSERT INTO job_positions(id,name,description,active) VALUES (?,?,?,?)", INACTIVE,"Inactive QA",null,false);
        jdbc.update("INSERT INTO job_positions(id,name,description,active) VALUES (?,?,?,?)", EMPTY,"Empty QA",null,true);
        jdbc.update("INSERT INTO skills(id,code,name,category,active) VALUES (?,?,?,?,?)", JAVA,"CAREER_QA_JAVA","Java","TECHNICAL",true);
        jdbc.update("INSERT INTO skills(id,code,name,category,active) VALUES (?,?,?,?,?)", SQL,"CAREER_QA_SQL","SQL","TECHNICAL",true);
        jdbc.update("INSERT INTO position_skill_requirements(position_id,skill_id,required_level) VALUES (?,?,?)", ACTIVE,JAVA,4);
        jdbc.update("INSERT INTO position_skill_requirements(position_id,skill_id,required_level) VALUES (?,?,?)", ACTIVE,SQL,3);
        jdbc.update("INSERT INTO position_skill_requirements(position_id,skill_id,required_level) VALUES (?,?,?)", INACTIVE,JAVA,4);
    }

    @AfterEach void neverCallsGemini() { verifyNoInteractions(gemini); }

    private String path(long id) { return "/api/ai/career/positions/" + id + "/context"; }
    private HttpResponse<String> get(long id, String token) throws Exception { return send("GET",path(id),token,null); }
    private void confirmed(Session employee, long skill, int level) {
        jdbc.update("INSERT INTO employee_skills(employee_id,skill_id,level,confirmed_at) VALUES (?,?,?,CURRENT_TIMESTAMP)", employee.id(),skill,level);
    }
    private Map<?,?> read(HttpResponse<String> r) throws Exception {
        assertThat(r.statusCode()).isEqualTo(200);
        return JSON.readValue(r.body(), Map.class);
    }
    private Map<?,?> skill(Map<?,?> body, long id) {
        return ((List<?>)body.get("skills")).stream().map(x -> (Map<?,?>)x)
                .filter(x -> ((Number)x.get("skillId")).longValue()==id).findFirst().orElseThrow();
    }
    @Test void requiresValidJwt() throws Exception {
        for (String token : java.util.Arrays.asList(null,"invalid-test-jwt")) {
            assertThat(get(ACTIVE,token).statusCode()).isEqualTo(401);
        }
    }
    @Test void otherRolesAreDenied() throws Exception {
        for (var role : List.of(UserRole.ADMIN,UserRole.HR,UserRole.MANAGER)) {
            assertThat(get(ACTIVE,login(role).token()).statusCode()).isEqualTo(403);
        }
    }
    @Test void employeeIsolationAndOfficialLevels() throws Exception {
        var a=login(UserRole.EMPLOYEE); var b=login(UserRole.EMPLOYEE);
        confirmed(a,JAVA,4); confirmed(a,SQL,1); confirmed(b,JAVA,2);
        var response=get(ACTIVE,a.token()); var first=read(response);
        var second=read(get(ACTIVE,b.token()));
        assertThat(first.get("positionName")).isEqualTo("Synthetic Developer");
        assertThat(first.get("achieved")).isEqualTo(1);
        assertThat(first.get("outstanding")).isEqualTo(1);
        assertThat(first.get("coveragePercent")).isEqualTo(50);
        assertThat(skill(first,JAVA).get("confirmedLevel")).isEqualTo(4);
        assertThat(skill(first,SQL).get("gap")).isEqualTo(2);
        assertThat(skill(second,JAVA).get("confirmedLevel")).isEqualTo(2);
        assertThat(skill(second,SQL).get("status")).isEqualTo("MISSING");
        assertThat(second.get("coveragePercent")).isEqualTo(0);
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(response.body()).doesNotContain("employeeId","username","not-in-context","passwordHash");
    }
    @Test void requestCannotSelectAnotherEmployee() throws Exception {
        var a=login(UserRole.EMPLOYEE); var b=login(UserRole.EMPLOYEE);
        confirmed(b,JAVA,5);
        var body=read(send("GET",path(ACTIVE)+"?employeeId="+b.id(),a.token(),null));
        assertThat(skill(body,JAVA).get("confirmedLevel")).isEqualTo(0);
    }
    @Test void missingSkillsAreZeroNotFabricated() throws Exception {
        var body=read(get(ACTIVE,login(UserRole.EMPLOYEE).token()));
        assertThat(body.get("coveragePercent")).isEqualTo(0);
        assertThat(body.get("outstanding")).isEqualTo(2);
        assertThat(skill(body,JAVA).get("gap")).isEqualTo(4);
    }
    @Test void invalidPositionIdRejected() throws Exception {
        assertThat(get(0,login(UserRole.EMPLOYEE).token()).statusCode()).isEqualTo(400);
    }
    @Test void inactiveMissingAndEmptyFrameworkRejected() throws Exception {
        var token=login(UserRole.EMPLOYEE).token();
        assertThat(get(INACTIVE,token).statusCode()).isEqualTo(404);
        assertThat(get(900099,token).statusCode()).isEqualTo(404);
        assertThat(get(EMPTY,token).statusCode()).isEqualTo(409);
    }
    @Test void revokedSessionRejected() throws Exception {
        var a=login(UserRole.EMPLOYEE);
        assertThat(jdbc.update("UPDATE user_accounts SET session_version=session_version+1 WHERE id=?",a.id())).isEqualTo(1);
        assertThat(get(ACTIVE,a.token()).statusCode()).isEqualTo(401);
    }
    @Test void repeatedReadsDoNotChangeConfirmedSkills() throws Exception {
        var a=login(UserRole.EMPLOYEE); confirmed(a,JAVA,3);
        var before=jdbc.queryForList("SELECT * FROM employee_skills WHERE employee_id=?",a.id());
        var first=read(get(ACTIVE,a.token()));
        assertThat(read(get(ACTIVE,a.token()))).isEqualTo(first);
        assertThat(jdbc.queryForList("SELECT * FROM employee_skills WHERE employee_id=?",a.id())).isEqualTo(before);
    }
    private Session login(UserRole role) throws Exception {
        String username = "career_" + UUID.randomUUID().toString().replace("-", "");
        var account = accounts.saveAndFlush(new UserAccount(username, encoder.encode(PASSWORD), "Synthetic QA", role));
        var response = send("POST", "/api/auth/login", null, JSON.writeValueAsString(Map.of("username", username, "password", PASSWORD)));
        assertThat(response.statusCode()).isEqualTo(200);
        Map<?, ?> body = JSON.readValue(response.body(), Map.class);
        assertThat(body.get("token")).isInstanceOf(String.class);
        return new Session(account.getId(), (String) body.get("token"));
    }
    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15));
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (path.endsWith("/stream")) builder.header("Accept", "text/event-stream");
        var request = builder.header("Content-Type", "application/json")
            .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }
}
