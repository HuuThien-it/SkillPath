package com.skilldevelopment.auth;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:passwordreset;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never",
        "app.jwt.secret=password-reset-integration-test-fixture-only",
        "app.seed-admin=false",
        "MAIL_USERNAME=sender@example.test"
})
class PasswordResetIntegrationTest {
    private static final String OLD_PASSWORD = "Old-Qa-Password1!";
    private static final String NEW_PASSWORD = "New-Qa-Password2!";
    private static final String EMAIL = "employee@example.test";
    private static final String RESET = "/api/auth/password/";

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserAccountRepository accounts;
    @Autowired PasswordEncoder encoder;
    @MockitoBean JavaMailSender mail;
    private final HttpClient client = HttpClient.newHttpClient();
    private String username;
    private long accountId;

    @DynamicPropertySource
    static void useDisposableMysql(DynamicPropertyRegistry properties) {
        String port = System.getenv("SKILLPATH_OTP_QA_MYSQL_PORT");
        if (port == null) return;
        int qaPort = Integer.parseInt(port);
        String password = System.getenv("SKILLPATH_OTP_QA_MYSQL_PASSWORD");
        if (qaPort < 49152 || qaPort > 65535 || password == null || password.isBlank()) {
            throw new IllegalArgumentException("MySQL QA requires a disposable loopback port and QA password");
        }
        properties.add("spring.datasource.url",
                () -> "jdbc:mysql://127.0.0.1:" + qaPort + "/skillpath_otp_qa?allowPublicKeyRetrieval=true&sslMode=DISABLED");
        properties.add("spring.datasource.driver-class-name", () -> "com.mysql.cj.jdbc.Driver");
        properties.add("spring.datasource.username", () -> "skillpath_otp_test");
        properties.add("spring.datasource.password", () -> password);
    }

    @BeforeEach
    void setup() {
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS user_profiles (user_id BIGINT PRIMARY KEY, email VARCHAR(160))
                """);
        jdbc.execute("""
                CREATE TABLE IF NOT EXISTS password_reset_requests (
                    user_id BIGINT PRIMARY KEY, email VARCHAR(160) NOT NULL, otp_hash VARCHAR(64),
                    expires_at TIMESTAMP(6) NOT NULL, wrong_attempts INT NOT NULL,
                    verified_at TIMESTAMP(6), token_hash VARCHAR(64), token_expires_at TIMESTAMP(6),
                    sent_at TIMESTAMP(6) NOT NULL, window_started TIMESTAMP(6) NOT NULL, sent_count INT NOT NULL
                )
                """);
        jdbc.update("DELETE FROM user_profiles");
        username = "qa_" + UUID.randomUUID().toString().substring(0, 12);
        accountId = accounts.saveAndFlush(
                new UserAccount(username, encoder.encode(OLD_PASSWORD), "QA Employee", UserRole.EMPLOYEE)).getId();
        jdbc.update("INSERT INTO user_profiles (user_id, email) VALUES (?, ?)", accountId, EMAIL);
    }

    @Test
    void resetsOnceRevokesOldJwtPreservesRoleAndKeepsResendCooldown() throws Exception {
        String oldJwt = token(login(OLD_PASSWORD), "token");
        assertStatus(send("GET", "/api/auth/me", oldJwt, null), 200);
        assertStatus(send("GET", "/api/users", oldJwt, null), 403);

        assertStatus(forgot(EMAIL.toUpperCase(Locale.ROOT)), 200);
        String otp = deliveredCode();
        String resetToken = token(verifyCode(otp), "resetToken");
        assertStatus(verifyCode(otp), 400);
        assertStatus(reset(resetToken, "Aa1!" + "ệ".repeat(23)), 400);
        assertStatus(reset(resetToken, OLD_PASSWORD), 400);
        assertStatus(reset(resetToken, NEW_PASSWORD), 200);
        assertStatus(reset(resetToken, "Another-Qa-Password3!"), 400);

        assertStatus(login(OLD_PASSWORD), 401);
        assertStatus(send("GET", "/api/auth/me", oldJwt, null), 401);
        String newJwt = token(login(NEW_PASSWORD), "token");
        assertStatus(send("GET", "/api/auth/me", newJwt, null), 200);
        assertStatus(send("GET", "/api/users", newJwt, null), 403);

        assertStatus(forgot(EMAIL), 200);
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
        assertThat(jdbc.queryForObject("SELECT sent_count FROM password_reset_requests WHERE user_id=?",
                Integer.class, accountId)).isEqualTo(1);
    }

    @Test
    void persistsWrongAttemptsRejectsExpiredOtpAndCapsHourlySends() throws Exception {
        assertStatus(forgot(EMAIL), 200);
        String otp = deliveredCode();
        String wrong = otp.equals("000000") ? "000001" : "000000";
        for (int attempt = 1; attempt < 5; attempt++) {
            var response = verifyCode(wrong);
            assertStatus(response, 422);
            assertThat(response.body()).contains("Bạn đã nhập sai mã OTP");
        }
        assertStatus(verifyCode(wrong), 429);
        assertStatus(verifyCode(otp), 429);
        assertThat(jdbc.queryForObject("SELECT wrong_attempts FROM password_reset_requests WHERE user_id=?",
                Integer.class, accountId)).isEqualTo(5);

        jdbc.update("UPDATE password_reset_requests SET expires_at=? WHERE user_id=?",
                Timestamp.from(Instant.now().minusSeconds(60)), accountId);
        var expired = verifyCode(otp);
        assertStatus(expired, 400);
        assertThat(expired.body()).contains("đã hết hạn");

        jdbc.update("""
                UPDATE password_reset_requests SET sent_at=?, sent_count=5
                WHERE user_id=?
                """, Timestamp.from(Instant.now().minusSeconds(120)), accountId);
        assertStatus(forgot(EMAIL), 200);
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void validatesEmailAndUsesSameDeliveryResponseForUnknownAddress() throws Exception {
        var invalid = forgot("invalid-address");
        assertStatus(invalid, 400);
        assertThat(invalid.body()).contains("Nhập địa chỉ email hợp lệ");
        var unknown = forgot("unknown@example.test");
        var alias = forgot("émployee@example.test");
        var registered = forgot(EMAIL);
        assertStatus(unknown, 200);
        assertStatus(registered, 200);
        assertStatus(alias, 200);
        assertThat(alias.body()).isEqualTo(registered.body());
        assertThat(unknown.body()).isEqualTo(registered.body());
        deliveredCode();
    }

    @Test
    void resetTokenExpiresAndResendCannotReviveIt() throws Exception {
        assertStatus(forgot(EMAIL), 200);
        var firstToken = token(verifyCode(deliveredCode()), "resetToken");
        var past = Timestamp.from(Instant.now().minusSeconds(120));
        jdbc.update("UPDATE password_reset_requests SET token_expires_at=?, sent_at=? WHERE user_id=?",
                past, past, accountId);
        var expired = reset(firstToken, NEW_PASSWORD);
        assertStatus(expired, 400);
        assertThat(expired.body()).contains("đã hết hạn");
        assertStatus(forgot(EMAIL), 200);
        assertStatus(reset(firstToken, NEW_PASSWORD), 400);
        verify(mail, times(2)).send(any(SimpleMailMessage.class));
    }

    @Test
    void mailFailureRollsBackAndAllowsRetry() throws Exception {
        doThrow(new MailSendException("simulated failure")).doNothing().when(mail).send(any(SimpleMailMessage.class));
        assertStatus(forgot(EMAIL), 503);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM password_reset_requests WHERE user_id=?",
                Integer.class, accountId)).isZero();
        assertStatus(forgot(EMAIL), 200);
        verify(mail, times(2)).send(any(SimpleMailMessage.class));
    }

    private HttpResponse<String> forgot(String email) throws Exception {
        return post(RESET + "forgot", "{\"email\":\"" + email + "\"}");
    }

    private HttpResponse<String> verifyCode(String otp) throws Exception {
        return post(RESET + "verify", "{\"email\":\"" + EMAIL + "\",\"otp\":\"" + otp + "\"}");
    }

    private HttpResponse<String> reset(String resetToken, String password) throws Exception {
        return post(RESET + "reset", "{\"email\":\"" + EMAIL + "\",\"resetToken\":\"" + resetToken
                + "\",\"newPassword\":\"" + password + "\"}");
    }

    private HttpResponse<String> login(String password) throws Exception {
        return post("/api/auth/login", "{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}");
    }

    private String deliveredCode() {
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(EMAIL);
        var matcher = Pattern.compile(": ([0-9]{6})\\n").matcher(message.getValue().getText());
        assertThat(matcher.find()).as("mail contains six-digit OTP").isTrue();
        return matcher.group(1);
    }

    private static String token(HttpResponse<String> response, String field) {
        assertStatus(response, 200);
        var matcher = Pattern.compile("\"" + field + "\":\"([^\"]+)\"").matcher(response.body());
        assertThat(matcher.find()).as("response contains requested credential").isTrue();
        return matcher.group(1);
    }

    private static void assertStatus(HttpResponse<String> response, int expected) {
        assertThat(response.statusCode()).as("%s %s", response.request().method(), response.uri().getPath())
                .isEqualTo(expected);
    }

    private HttpResponse<String> post(String path, String body) throws Exception {
        return send("POST", path, null, body);
    }

    private HttpResponse<String> send(String method, String path, String jwt, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Content-Type", "application/json");
        if (jwt != null) {
            builder.header("Authorization", "Bearer " + jwt);
        }
        var publisher = body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body);
        return client.send(builder.method(method, publisher).build(), HttpResponse.BodyHandlers.ofString());
    }
}
