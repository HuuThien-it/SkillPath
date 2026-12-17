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
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Real HTTP/JWT and H2; no external provider calls. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:copilot_http_security;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.jwt.secret=local-copilot-http-test-only-not-for-deployment",
    "app.jwt.issuer=skillpath-copilot-http-test",
    "app.seed-admin=false", "app.notifications.enabled=false", "app.messaging.enabled=false",
    "app.messaging.workflow-email-enabled=false", "spring.rabbitmq.listener.simple.auto-startup=false",
    "skillpath.ai.enabled=false", "SKILLPATH_AI_CHAT_ENABLED=false", "GEMINI_API_KEY="
})
class CopilotHttpSecurityTest {
    private static final String ROOT = "/api/ai/copilot";
    private static final String PASSWORD = "qa-test-password";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    @LocalServerPort int port;
    @Autowired UserAccountRepository accounts;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean GeminiCopilotService gemini;
    record Session(long id, String token) { }

    @Test void anonymousCannotAccessAnyEndpoint() throws Exception {
        assertDeniedEverywhere(null);
        verifyNoInteractions(gemini);
    }

    @Test void malformedBearerCannotAccessAnyEndpoint() throws Exception {
        assertDeniedEverywhere("invalid-test-jwt");
        verifyNoInteractions(gemini);
    }

    @ParameterizedTest @EnumSource(UserRole.class)
    void catalogOnlyContainsRoleSpecificTopics(UserRole role) throws Exception {
        var session = login(role);
        when(gemini.model()).thenReturn("gemini-test-model");
        when(gemini.ready()).thenReturn(true);
        var response = send("GET", ROOT, session.token(), null);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        Map<?, ?> catalog = JSON.readValue(response.body(), Map.class);
        Set<?> actual = ((List<?>) catalog.get("topics")).stream()
            .map(t -> ((Map<?, ?>) t).get("id")).collect(Collectors.toSet());
        Set<String> expected = switch (role) {
            case ADMIN -> Set.of("analytics", "governance", "skills");
            case HR, MANAGER -> Set.of("team-learning", "analytics", "skills");
            case EMPLOYEE -> Set.of("skill-gap", "roadmap", "skills");
        };
        assertThat(actual.equals(expected)).isTrue();
        assertThat(response.body()).doesNotContain("\"prompt\"", "\"key\"", "\"password\"");
    }

    @Test void crossRoleAndUnknownPresetNeverReachProvider() throws Exception {
        var employee = login(UserRole.EMPLOYEE);
        var admin = login(UserRole.ADMIN);
        for (String path : List.of("/ask", "/stream")) {
            assertThat(send("POST", ROOT + path, employee.token(), topic("analytics")).statusCode()).isEqualTo(403);
            assertThat(send("POST", ROOT + path, admin.token(), topic("roadmap")).statusCode()).isEqualTo(403);
            assertThat(send("POST", ROOT + path, employee.token(), topic("unknown-test-topic")).statusCode()).isEqualTo(403);
            assertThat(send("POST", ROOT + path, employee.token(), "{}").statusCode()).isEqualTo(400);
        }
        verifyNoInteractions(gemini);
    }

    @Test void disabledChatNeverReachesProvider() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        when(gemini.chatEnabled()).thenReturn(false);
        assertThat(send("POST", ROOT + "/chat/stream", session.token(), chat("Java Core?", true)).statusCode()).isEqualTo(403);
        verify(gemini, never()).streamChat(anyList(), any());
    }

    @Test void invalidChatNeverReachesProvider() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        when(gemini.chatEnabled()).thenReturn(true);
        for (String body : List.of(chat("Java Core?", false), chat("qa@example.com", true),
                chat("x".repeat(601), true), "{\"question\":\"Java?\",\"confirmed\":true}",
                "{\"question\":\"Java?\",\"confirmed\":true,\"history\":[{\"question\":\"SQL?\",\"answer\":\"qa@example.com\"}]}")) {
            assertThat(send("POST", ROOT + "/chat/stream", session.token(), body).statusCode()).isEqualTo(400);
        }
        verify(gemini, never()).streamChat(anyList(), any());
    }

    @Test void authorizedPresetReturnsUtf8SseAndTerminalMetadata() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        when(gemini.model()).thenReturn("gemini-test-model");
        when(gemini.stream(any(CopilotCatalog.Topic.class), eq(false), any(GeminiCopilotService.DeltaSink.class)))
            .thenAnswer(inv -> {
                GeminiCopilotService.DeltaSink sink = inv.getArgument(2);
                sink.send("Kỹ năng "); sink.send("Java");
                return new GeminiCopilotService.StreamReply(false, 15, 5);
            });
        var response = send("POST", ROOT + "/stream", session.token(), topic("skill-gap"));
        assertStream(response);
        verify(gemini).stream(argThat(t -> t.id().equals("skill-gap")), eq(false), any());
    }

    @Test void acceptedDemoChatStreamsWithoutPresetCache() throws Exception {
        var session = login(UserRole.HR);
        when(gemini.chatEnabled()).thenReturn(true);
        when(gemini.model()).thenReturn("gemini-test-model");
        when(gemini.streamChat(anyList(), any(GeminiCopilotService.DeltaSink.class))).thenAnswer(inv -> {
            GeminiCopilotService.DeltaSink sink = inv.getArgument(1);
            sink.send("Kỹ năng "); sink.send("Java");
            return new GeminiCopilotService.StreamReply(false, 15, 5);
        });
        assertStream(send("POST", ROOT + "/chat/stream", session.token(), chat("Java Core?", true)));
        verify(gemini).streamChat(argThat(c -> c.size() == 1 && "user".equals(c.getFirst().get("role"))), any());
        verify(gemini, never()).stream(any(), anyBoolean(), any());
    }

    @ParameterizedTest @ValueSource(strings = {"revoke", "lock", "role"})
    void oldJwtCannotAccessCopilotAfterAccountChanges(String change) throws Exception {
        var session = login(UserRole.EMPLOYEE);
        String sql = switch (change) {
            case "revoke" -> "UPDATE user_accounts SET session_version=session_version+1 WHERE id=?";
            case "lock" -> "UPDATE user_accounts SET active=false WHERE id=?";
            case "role" -> "UPDATE user_accounts SET role='HR' WHERE id=?";
            default -> throw new IllegalArgumentException();
        };
        assertThat(jdbc.update(sql, session.id())).isEqualTo(1);
        assertDeniedEverywhere(session.token());
        verifyNoInteractions(gemini);
    }

    @Test void upstreamFailureAfterDeltaIsAnErrorNotDone() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        when(gemini.stream(any(CopilotCatalog.Topic.class), eq(false), any(GeminiCopilotService.DeltaSink.class)))
            .thenAnswer(inv -> {
                GeminiCopilotService.DeltaSink sink = inv.getArgument(2);
                sink.send("Kỹ năng ");
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT");
            });
        var response = send("POST", ROOT + "/stream", session.token(), topic("skills"));
        assertThat(response.statusCode()).isEqualTo(200); // HTTP headers already committed by delta
        assertThat(response.body()).contains("\"type\":\"delta\"", "\"type\":\"error\"", "\"status\":504")
            .doesNotContain("\"type\":\"done\"");
    }

    private static final String KNOWLEDGE = "/api/ai/knowledge/search";

    @Test void knowledgeRequiresValidJwt() throws Exception {
        for (String token : java.util.Arrays.asList(null, "invalid-test-jwt")) {
            assertThat(send("POST", KNOWLEDGE, token, knowledgeQuestion("Skill Gap")).statusCode()).isEqualTo(401);
        }
        verifyNoInteractions(gemini);
    }

    @ParameterizedTest @EnumSource(UserRole.class)
    void knowledgeReturnsAuthorizedReferencesWithSource(UserRole role) throws Exception {
        var session = login(role);
        String question = switch (role) {
            case ADMIN -> "Quản trị tài khoản";
            case HR -> "Chu kỳ đánh giá";
            case MANAGER -> "Phạm vi quyền Manager";
            case EMPLOYEE -> "Skill Gap";
        };
        String expected = switch (role) {
            case ADMIN -> "account-administration";
            case HR -> "assessment-cycles";
            case MANAGER -> "manager-scope";
            case EMPLOYEE -> "skill-gap";
        };
        var response = send("POST", KNOWLEDGE, session.token(), knowledgeQuestion(question));
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        var body = JSON.readValue(response.body(), Map.class);
        assertThat(body.get("status")).isEqualTo("REFERENCES");
        var refs = (List<?>) body.get("references");
        assertThat(refs).isNotEmpty();
        assertThat(((Map<?, ?>) refs.getFirst()).get("id")).isEqualTo(expected);
        var kb = KnowledgeBase.load();
        for (Object item : refs) {
            var ref = (Map<?, ?>) item;
            var article = kb.find(role.name(), (String) ref.get("id")).orElseThrow();
            assertThat(ref.get("excerpt")).isEqualTo(article.text());
            assertThat(ref.get("source")).isEqualTo(article.source());
            assertThat(ref.get("section")).isEqualTo(article.section());
            assertThat(ref.get("sourceCommit")).isEqualTo(KnowledgeBase.SOURCE_COMMIT);
            assertThat(ref.get("corpusVersion")).isEqualTo(KnowledgeBase.VERSION);
        }
        assertThat(response.body()).doesNotContain("\"score\"", "\"roles\"");
        verifyNoInteractions(gemini);
    }

    @Test void knowledgeRejectsRoleOverrideAndUnrelatedQuestions() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        for (String request : List.of(
                JSON.writeValueAsString(Map.of("question", "Quản trị tài khoản", "role", "ADMIN")),
                knowledgeQuestion("Quang phổ thiên hà"))) {
            var response = send("POST", KNOWLEDGE, session.token(), request);
            // Unknown input fields may be rejected by JSON config; neither case may expose documents.
            if (response.statusCode() == 400 && request.contains("\"role\"")) continue;
            assertThat(response.statusCode()).isEqualTo(200);
            var body = JSON.readValue(response.body(), Map.class);
            assertThat(body.get("status")).isEqualTo("NO_MATCH");
            assertThat((List<?>) body.get("references")).isEmpty();
        }
        verifyNoInteractions(gemini);
    }

    @Test void knowledgeRejectsInvalidQuestions() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        for (String request : List.of("{}", knowledgeQuestion(" "), knowledgeQuestion("x".repeat(601)), knowledgeQuestion("abc" + (char) 1)))
            assertThat(send("POST", KNOWLEDGE, session.token(), request).statusCode()).isEqualTo(400);
        verifyNoInteractions(gemini);
    }

    @Test void knowledgeReferenceIsNotPersonalizedAnswer() throws Exception {
        var session = login(UserRole.EMPLOYEE);
        var response = send("POST", KNOWLEDGE, session.token(), knowledgeQuestion("Skill Gap của tôi hiện là bao nhiêu?"));
        assertThat(response.statusCode()).isEqualTo(200);
        var body = JSON.readValue(response.body(), Map.class);
        assertThat(body).doesNotContainKey("answer");
        assertThat(response.body()).doesNotContain("Skill Gap của tôi hiện là bao nhiêu?");
        verifyNoInteractions(gemini);
    }

    private String knowledgeQuestion(String question) { return JSON.writeValueAsString(Map.of("question", question)); }

    private void assertStream(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Type").orElse("")).contains("text/event-stream");
        assertThat(response.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(response.body()).contains("data: ", "Kỹ năng ", "Java", "\"type\":\"done\"", "\"cached\":false", "\"firstTextMs\":5")
            .doesNotContain("\"type\":\"error\"");
    }
    private void assertDeniedEverywhere(String token) throws Exception {
        assertThat(send("GET", ROOT, token, null).statusCode()).isEqualTo(401);
        assertThat(send("POST", KNOWLEDGE, token, knowledgeQuestion("Skill Gap")).statusCode()).isEqualTo(401);
        for (String path : List.of("/ask", "/stream"))
            assertThat(send("POST", ROOT + path, token, topic("skills")).statusCode()).isEqualTo(401);
        assertThat(send("POST", ROOT + "/chat/stream", token, chat("Java?", true)).statusCode()).isEqualTo(401);
    }
    private Session login(UserRole role) throws Exception {
        String username = "copilot_" + UUID.randomUUID().toString().replace("-", "");
        var account = accounts.saveAndFlush(new UserAccount(username, encoder.encode(PASSWORD), "Synthetic QA", role));
        var response = send("POST", "/api/auth/login", null, JSON.writeValueAsString(Map.of("username", username, "password", PASSWORD)));
        assertThat(response.statusCode()).isEqualTo(200);
        Map<?, ?> body = JSON.readValue(response.body(), Map.class);
        assertThat(body.get("token")).isInstanceOf(String.class);
        return new Session(account.getId(), (String) body.get("token"));
    }
    private String topic(String id) { return JSON.writeValueAsString(Map.of("topicId", id)); }
    private String chat(String question, boolean confirmed) {
        return JSON.writeValueAsString(Map.of("question", question, "confirmed", confirmed, "history", List.of()));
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
