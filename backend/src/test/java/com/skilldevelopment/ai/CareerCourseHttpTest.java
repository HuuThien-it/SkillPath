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
    "spring.datasource.url=jdbc:h2:mem:career_course_http;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=local-career-course-test-only-not-for-deployment",
    "app.jwt.issuer=skillpath-career-course-test",
    "app.seed-admin=false", "app.notifications.enabled=false", "app.messaging.enabled=false",
    "app.messaging.workflow-email-enabled=false", "spring.rabbitmq.listener.simple.auto-startup=false",
    "skillpath.ai.enabled=false", "SKILLPATH_AI_CHAT_ENABLED=false", "GEMINI_API_KEY=", "SKILLPATH_AI_GROUNDED_DEMO_ENABLED=false"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CareerCourseHttpTest {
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
    private static final long JAVA = 900011, SQL = 900012, RETIRED = 900013, RETIRED_POSITION = 900004;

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
        jdbc.execute("CREATE TABLE IF NOT EXISTS skill_courses (id BIGINT PRIMARY KEY, skill_id BIGINT NOT NULL, target_level INT NOT NULL, title VARCHAR(150) NOT NULL, resource_url VARCHAR(500), active BOOLEAN NOT NULL)");
        jdbc.update("INSERT INTO skills(id,code,name,category,active) VALUES (?,?,?,?,?)", RETIRED,"CAREER_QA_RETIRED","Retired skill","TECHNICAL",false);
        jdbc.update("INSERT INTO job_positions(id,name,description,active) VALUES (?,?,?,?)", RETIRED_POSITION,"Retired framework",null,true);
        jdbc.update("INSERT INTO position_skill_requirements(position_id,skill_id,required_level) VALUES (?,?,?)", RETIRED_POSITION,RETIRED,3);
        addCourse(910001,JAVA,1,true,"https://example.org/basics");
        addCourse(910002,JAVA,2,true,null);
        addCourse(910003,JAVA,3,true,null);
        addCourse(910004,JAVA,3,true,null);
        addCourse(910005,JAVA,3,true,null);
        addCourse(910006,JAVA,4,true,"javascript:alert(1)");
        addCourse(910007,JAVA,5,true,null);
        addCourse(910000,JAVA,3,false,null);
        addCourse(910009,SQL,2,true,null);
        addCourse(910010,RETIRED,2,true,null);
    }

    private void addCourse(long id,long skill,int level,boolean active,String url) {
        jdbc.update("INSERT INTO skill_courses(id,skill_id,target_level,title,resource_url,active) VALUES (?,?,?,?,?,?)",id,skill,level,"QA course "+id,url,active);
    }

    @AfterEach void neverCallsGemini() { verifyNoInteractions(gemini); }

    private String path(long id) { return "/api/ai/career/positions/" + id + "/courses"; }
    private HttpResponse<String> get(long id, String token) throws Exception { return send("GET",path(id),token,null); }
    private void confirmed(Session employee, long skill, int level) {
        jdbc.update("INSERT INTO employee_skills(employee_id,skill_id,level,confirmed_at) VALUES (?,?,?,CURRENT_TIMESTAMP)", employee.id(),skill,level);
    }
    private Map<?,?> read(HttpResponse<String> r) throws Exception {
        assertThat(r.statusCode()).isEqualTo(200);
        return JSON.readValue(r.body(), Map.class);
    }
    @Test void requiresJwtAndEmployeeRole() throws Exception {
        for (String token : java.util.Arrays.asList(null,"invalid-test-jwt")) {
            assertThat(get(ACTIVE,token).statusCode()).isEqualTo(401);
        }
        for (var role : List.of(UserRole.ADMIN,UserRole.HR,UserRole.MANAGER)) {
            assertThat(get(ACTIVE,login(role).token()).statusCode()).isEqualTo(403);
        }
    }
    private List<?> skills(Map<?,?> response) { return (List<?>)response.get("skills"); }
    private List<?> courses(Map<?,?> response) { return (List<?>)((Map<?,?>)skills(response).getFirst()).get("courses"); }
    private List<Integer> ids(List<?> courses) {
        return courses.stream().map(c->((Number)((Map<?,?>)c).get("courseId")).intValue()).toList();
    }
    @Test void matchesOwnGapAndCapsResults() throws Exception {
        var a=login(UserRole.EMPLOYEE); var b=login(UserRole.EMPLOYEE);
        confirmed(a,JAVA,2); confirmed(a,SQL,3); confirmed(b,JAVA,3); confirmed(b,SQL,3);
        var r=send("GET",path(ACTIVE)+"?employeeId="+b.id(),a.token(),null);
        var first=read(r); var second=read(get(ACTIVE,b.token()));
        assertThat(ids(courses(first))).containsExactly(910003,910004,910005);
        assertThat(ids(courses(second))).containsExactly(910006);
        assertThat(((Map<?,?>)courses(first).getFirst()).get("nextLevel")).isEqualTo(true);
        assertThat(r.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(r.body()).doesNotContain("employeeId","username","not-in-context","passwordHash");
    }
    @Test void excludesInactiveAndOutOfRangeAndSuppressesUnsafeLink() throws Exception {
        var a=login(UserRole.EMPLOYEE); confirmed(a,JAVA,3); confirmed(a,SQL,3);
        var r=read(get(ACTIVE,a.token()));
        assertThat(ids(courses(r))).containsExactly(910006);
        assertThat(((Map<?,?>)courses(r).getFirst()).get("resourceUrl")).isNull();
        var retired=read(get(RETIRED_POSITION,a.token()));
        assertThat(retired.get("skillsWithoutCourses")).isEqualTo(1);
        assertThat(courses(retired)).isEmpty();
    }
    @Test void noRecommendationForAchievedSkillsAndEmptyCatalogIsExplicit() throws Exception {
        var a=login(UserRole.EMPLOYEE); confirmed(a,JAVA,4); confirmed(a,SQL,2);
        var r=read(get(ACTIVE,a.token()));
        assertThat(skills(r).size()).isEqualTo(1);
        assertThat(((Map<?,?>)skills(r).getFirst()).get("skillId")).isEqualTo((int)SQL);
        assertThat(r.get("skillsWithoutCourses")).isEqualTo(1);
        assertThat(courses(r)).isEmpty();
        var b=login(UserRole.EMPLOYEE); confirmed(b,JAVA,5); confirmed(b,SQL,3);
        assertThat(skills(read(get(ACTIVE,b.token())))).isEmpty();
    }
    @Test void invalidAndRevokedRequestsRejected() throws Exception {
        var a=login(UserRole.EMPLOYEE);
        assertThat(get(0,a.token()).statusCode()).isEqualTo(400);
        assertThat(get(INACTIVE,a.token()).statusCode()).isEqualTo(404);
        assertThat(get(EMPTY,a.token()).statusCode()).isEqualTo(409);
        assertThat(jdbc.update("UPDATE user_accounts SET session_version=session_version+1 WHERE id=?",a.id())).isEqualTo(1);
        assertThat(get(ACTIVE,a.token()).statusCode()).isEqualTo(401);
    }
    @Test void repeatedReadsDoNotWrite() throws Exception {
        var a=login(UserRole.EMPLOYEE); confirmed(a,JAVA,3);
        var before=jdbc.queryForList("SELECT * FROM employee_skills WHERE employee_id=?",a.id());
        var catalog=jdbc.queryForList("SELECT * FROM skill_courses ORDER BY id");
        var first=read(get(ACTIVE,a.token()));
        assertThat(read(get(ACTIVE,a.token()))).isEqualTo(first);
        assertThat(jdbc.queryForList("SELECT * FROM employee_skills WHERE employee_id=?",a.id())).isEqualTo(before);
        assertThat(jdbc.queryForList("SELECT * FROM skill_courses ORDER BY id")).isEqualTo(catalog);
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
