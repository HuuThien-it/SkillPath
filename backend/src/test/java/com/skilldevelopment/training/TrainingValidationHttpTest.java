package com.skilldevelopment.training;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.auth.UserRole;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "spring.datasource.url=jdbc:h2:mem:training_validation_http;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.jwt.secret=local-training-validation-test-only-not-for-deployment",
        "app.jwt.issuer=skillpath-training-validation-test",
        "app.seed-admin=false",
        "app.notifications.enabled=false",
        "app.messaging.enabled=false",
        "app.messaging.workflow-email-enabled=false",
        "spring.rabbitmq.listener.simple.auto-startup=false",
        "skillpath.ai.enabled=false",
        "SKILLPATH_AI_CHAT_ENABLED=false",
        "GEMINI_API_KEY=",
        "SKILLPATH_AI_GROUNDED_DEMO_ENABLED=false"
    }
)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class TrainingValidationHttpTest {

    private static final String API = "/api/training";
    private static final String PASSWORD = "synthetic-qa-password";

    private static final JsonMapper JSON =
            JsonMapper.builder().build();

    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    @LocalServerPort int port;

    @Autowired UserAccountRepository accounts;
    @Autowired PasswordEncoder encoder;

    private String employeeToken;
    private String adminToken;

    @BeforeAll
    void setup() throws Exception {
        employeeToken = login(UserRole.EMPLOYEE);
        adminToken = login(UserRole.ADMIN);
    }

    @Test
    void rejectsOversizedPage() throws Exception {
        assertBadRequest("/enrollments?size=99");
        assertBadRequest("/enrollments?size=51");
    }

    @Test
    void rejectsNonPositivePageSize() throws Exception {
        assertBadRequest("/enrollments?size=0");
        assertBadRequest("/enrollments?size=-1");
    }

    @Test
    void rejectsInvalidPageIndex() throws Exception {
        assertBadRequest("/enrollments?page=-1");
        assertBadRequest("/enrollments?page=10001");
    }

    @Test
    void rejectsInvalidRecognitionEmployeeId() throws Exception {
        assertBadRequest("/recognition-history?employeeId=0");
        assertBadRequest("/recognition-history?employeeId=-1");
    }

    @Test
    void rejectsInvalidPathId() throws Exception {
        assertBadRequest("/enrollments/0");
        assertBadRequest("/enrollments/-1");
    }

    @Test
    void preservesAuthentication() throws Exception {
        assertThat(get("/enrollments", null).statusCode())
                .isEqualTo(401);
    }

    @Test
    void preservesRoleAuthorization() throws Exception {
        assertThat(get("/enrollments", adminToken).statusCode())
                .isEqualTo(403);
    }

    private void assertBadRequest(String path) throws Exception {
        var response = get(path, employeeToken);

        assertThat(response.statusCode())
                .as(path)
                .isEqualTo(400);

        var body = JSON.readValue(response.body(), Map.class);

        assertThat(body.get("message"))
                .isEqualTo("Invalid request parameters");
    }

    private String login(UserRole role) throws Exception {
        String username = "tv_" + UUID.randomUUID()
                .toString().replace("-", "");

        var account = new UserAccount(
                username,
                encoder.encode(PASSWORD),
                "Synthetic QA",
                role
        );

        accounts.saveAndFlush(account);

        var response = client.send(
                HttpRequest.newBuilder(
                        URI.create("http://127.0.0.1:" + port + "/api/auth/login"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(
                            JSON.writeValueAsString(Map.of(
                                    "username", username,
                                    "password", PASSWORD))))
                    .build(),
                HttpResponse.BodyHandlers.ofString()
        );

        assertThat(response.statusCode()).isEqualTo(200);

        var body = JSON.readValue(response.body(), Map.class);
        assertThat(body.get("token")).isInstanceOf(String.class);

        return (String) body.get("token");
    }

    private HttpResponse<String> get(String path, String token)
            throws Exception {

        var builder = HttpRequest.newBuilder(
                URI.create("http://127.0.0.1:" + port + API + path))
                .timeout(Duration.ofSeconds(15));

        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }

        return client.send(
                builder.GET().build(),
                HttpResponse.BodyHandlers.ofString()
        );
    }
}
