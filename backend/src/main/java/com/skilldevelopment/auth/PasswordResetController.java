package com.skilldevelopment.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Password recovery is scoped to the existing email in user_profiles.
 * No account creation, role change, or Google account linking occurs here.
 */
@RestController
@RequestMapping("/api/auth/password")
public class PasswordResetController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String DELIVERY_MESSAGE =
            "Nếu email đủ điều kiện và chưa vượt giới hạn gửi, SkillPath sẽ gửi mã OTP trong vài phút.";
    private static final String INVALID_OTP = "Mã OTP không tồn tại hoặc đã hết hạn. Hãy yêu cầu mã mới.";
    private static final String INVALID_RESET =
            "Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu mã OTP mới.";
    private static final int OTP_TTL_MINUTES = 5;
    private static final int RESET_TTL_MINUTES = 10;
    private static final int MAX_WRONG_CODES = 5;
    private static final int MAX_PER_HOUR = 5;
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final Duration IP_WINDOW = Duration.ofMinutes(15);
    private static final int IP_MAX_REQUESTS = 12;
    private static final ConcurrentHashMap<String, RateCounter> IP_COUNTS = new ConcurrentHashMap<>();

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final JavaMailSender mailer;
    private final String mailFrom;
    private final byte[] hmacKey;

    public PasswordResetController(JdbcTemplate jdbc, PasswordEncoder encoder, JavaMailSender mailer,
                                   @Value("${MAIL_USERNAME:}") String mailFrom,
                                   @Value("${app.jwt.secret}") String signingSecret) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.mailer = mailer;
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
        this.hmacKey = signingSecret.getBytes(StandardCharsets.UTF_8);
    }

    public record EmailInput(@NotBlank(message = "Nhập địa chỉ email hợp lệ.") @Email(message = "Nhập địa chỉ email hợp lệ.") @Size(max = 160, message = "Email dài tối đa 160 ký tự.") String email) { }
    public record CodeInput(@NotBlank(message = "Nhập địa chỉ email hợp lệ.") @Email(message = "Nhập địa chỉ email hợp lệ.") @Size(max = 160, message = "Email dài tối đa 160 ký tự.") String email,
                            @NotBlank String otp) { }
    public record ResetInput(@NotBlank(message = "Nhập địa chỉ email hợp lệ.") @Email(message = "Nhập địa chỉ email hợp lệ.") @Size(max = 160, message = "Email dài tối đa 160 ký tự.") String email,
                             @NotBlank String resetToken, @NotBlank String newPassword) { }
    public record Message(String message) { }
    public record Verified(String resetToken, String message) { }
    private record Account(long id, String passwordHash, long sessionVersion, String email) { }
    private record Stored(String otpHash, Timestamp expiresAt, int wrongAttempts,
                          Timestamp verifiedAt, String tokenHash, Timestamp tokenExpiresAt,
                          Timestamp sentAt, Timestamp windowStarted, int sentCount) { }
    private record RateCounter(long windowStarted, int count) { }

    @PostMapping("/forgot")
    @Transactional
    public Message forgot(@Valid @RequestBody EmailInput input, HttpServletRequest http) {
        String email = normalize(input.email());
        if (mailFrom.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ gửi OTP đang gián đoạn. Vui lòng thử lại sau.");
        }
        guardIp(http.getRemoteAddr());
        // FOR UPDATE serializes code issuance with verification and reset for this account.
        Account account = accountFor(email);
        if (account == null) {
            return new Message(DELIVERY_MESSAGE);
        }
        Instant now = Instant.now();
        Stored prev = storedFor(account.id());
        int count = 1;
        Timestamp windowStart = Timestamp.from(now);
        if (prev != null) {
            if (prev.sentAt() != null && Duration.between(prev.sentAt().toInstant(), now)
                    .compareTo(RESEND_COOLDOWN) < 0) {
                return new Message(DELIVERY_MESSAGE);
            }
            if (prev.windowStarted() != null && Duration.between(prev.windowStarted().toInstant(), now)
                    .compareTo(Duration.ofHours(1)) < 0) {
                count = prev.sentCount() + 1;
                windowStart = prev.windowStarted();
            }
        }
        if (count > MAX_PER_HOUR) {
            return new Message(DELIVERY_MESSAGE);
        }
        String otp = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        String hash = sign(account, "otp", otp);
        jdbc.update("""
                INSERT INTO password_reset_requests
                (user_id, email, otp_hash, expires_at, wrong_attempts,
                 verified_at, token_hash, token_expires_at, sent_at, window_started, sent_count)
                VALUES (?, ?, ?, ?, 0, NULL, NULL, NULL, ?, ?, ?)
                ON DUPLICATE KEY UPDATE email=VALUES(email), otp_hash=VALUES(otp_hash),
                  expires_at=VALUES(expires_at), wrong_attempts=0, verified_at=NULL,
                  token_hash=NULL, token_expires_at=NULL, sent_at=VALUES(sent_at),
                  window_started=VALUES(window_started), sent_count=VALUES(sent_count)
                """, account.id(), email, hash, Timestamp.from(now.plus(Duration.ofMinutes(OTP_TTL_MINUTES))),
                Timestamp.from(now), windowStart, count);
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(account.email());
        message.setSubject("SkillPath - Ma OTP dat lai mat khau");
        message.setText("Ma OTP SkillPath cua ban: " + otp + "\nMa co hieu luc 5 phut. "
                + "Khong chia se ma nay cho bat ky ai.\nNeu ban khong yeu cau, hay bo qua email nay.");
        try {
            mailer.send(message);
        } catch (MailException ex) {
            // Never log credential/OTP; rollback the challenge if mail failed.
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ gửi OTP đang gián đoạn. Vui lòng thử lại sau.");
        }
        return new Message(DELIVERY_MESSAGE);
    }

    @PostMapping("/verify")
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public Verified verify(@Valid @RequestBody CodeInput input) {
        String email = normalize(input.email());
        Account account = accountFor(email);
        Stored current = account == null ? null : storedFor(account.id());
        if (current == null || current.otpHash() == null || current.expiresAt() == null
                || !current.expiresAt().toInstant().isAfter(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, INVALID_OTP);
        }
        if (current.wrongAttempts() >= MAX_WRONG_CODES) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Đã nhập sai OTP 5 lần. Hãy yêu cầu mã mới sau thời gian chờ.");
        }
        boolean digits = input.otp().matches("[0-9]{6}");
        boolean matched = digits && matchesHash(current.otpHash(), sign(account, "otp", input.otp()));
        if (!matched) {
            jdbc.update("UPDATE password_reset_requests SET wrong_attempts=wrong_attempts+1 WHERE user_id=?", account.id());
            if (current.wrongAttempts() + 1 == MAX_WRONG_CODES) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Đã nhập sai OTP 5 lần. Hãy yêu cầu mã mới sau thời gian chờ.");
            }
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Bạn đã nhập sai mã OTP");
        }
        byte[] random = new byte[32];
        RANDOM.nextBytes(random);
        String resetToken = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        Instant now = Instant.now();
        jdbc.update("""
                UPDATE password_reset_requests SET otp_hash=NULL, verified_at=?, token_hash=?, token_expires_at=?
                WHERE user_id=?
                """, Timestamp.from(now), sign(account, "reset", resetToken),
                Timestamp.from(now.plus(Duration.ofMinutes(RESET_TTL_MINUTES))), account.id());
        return new Verified(resetToken, "OTP hợp lệ. Bạn có 10 phút để đặt mật khẩu mới.");
    }

    @PostMapping("/reset")
    @Transactional
    public Message reset(@Valid @RequestBody ResetInput input) {
        String email = normalize(input.email());
        validatePassword(input.newPassword());
        Account account = accountFor(email);
        Stored current = account == null ? null : storedFor(account.id());
        if (current == null || current.verifiedAt() == null || current.tokenHash() == null
                || current.tokenExpiresAt() == null || !current.tokenExpiresAt().toInstant().isAfter(Instant.now())
                || !matchesHash(current.tokenHash(), sign(account, "reset", input.resetToken()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    INVALID_RESET);
        }
        if (encoder.matches(input.newPassword(), account.passwordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        jdbc.update("""
                UPDATE user_accounts SET password_hash=?, session_version=session_version+1 WHERE id=? AND active=1
                """, encoder.encode(input.newPassword()), account.id());
        // Consume reset credentials while retaining the account's resend limits.
        jdbc.update("""
                UPDATE password_reset_requests SET otp_hash=NULL, verified_at=NULL, token_hash=NULL, token_expires_at=NULL
                WHERE user_id=?
                """, account.id());
        return new Message("Đổi mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.");
    }

    private void validatePassword(String value) {
        if (value == null || value.length() < 8 || value.length() > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải từ 8 đến 100 ký tự.");
        if (value.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu dài tối đa 72 byte UTF-8.");
        if (!value.matches("(?s).*[A-Z].*"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất một chữ hoa (A-Z).");
        if (!value.matches("(?s).*[a-z].*"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất một chữ thường (a-z).");
        if (!value.matches("(?s).*[0-9].*"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất một chữ số (0-9).");
        if (!value.matches("(?s).*[^A-Za-z0-9\\s].*"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu phải có ít nhất một ký tự đặc biệt.");
    }

    private Account accountFor(String email) {
        List<Account> a = jdbc.query("""
                SELECT u.id, u.password_hash, u.session_version, p.email FROM user_accounts u
                JOIN user_profiles p ON p.user_id=u.id
                WHERE LOWER(TRIM(p.email))=? AND u.active=1 FOR UPDATE
                """, (rs, i) -> new Account(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4).trim()),
                email).stream().filter(account -> normalize(account.email()).equals(email)).toList();
        return a.size() == 1 ? a.getFirst() : null;
    }
    private Stored storedFor(long userId) {
        List<Stored> r = jdbc.query("""
                SELECT otp_hash, expires_at, wrong_attempts, verified_at, token_hash, token_expires_at,
                       sent_at, window_started, sent_count
                FROM password_reset_requests WHERE user_id=? FOR UPDATE
                """, (rs, n) -> new Stored(rs.getString(1), rs.getTimestamp(2), rs.getInt(3),
                        rs.getTimestamp(4), rs.getString(5), rs.getTimestamp(6),
                        rs.getTimestamp(7), rs.getTimestamp(8), rs.getInt(9)), userId);
        return r.isEmpty() ? null : r.get(0);
    }
    private String sign(Account account, String purpose, String value) {
        String input = purpose + ":" + account.id() + ":" + account.sessionVersion()
                + ":" + normalize(account.email()) + ":" + value;
        try {
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(hmacKey, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(m.doFinal(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException("HMAC unavailable", e); }
    }
    private boolean matchesHash(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.US_ASCII), b.getBytes(StandardCharsets.US_ASCII));
    }
    private void guardIp(String ip) {
        String key = ip == null ? "unknown" : ip;
        long now = System.currentTimeMillis();
        RateCounter result = IP_COUNTS.compute(key, (k, old) -> {
            if (old == null || now - old.windowStarted() > IP_WINDOW.toMillis()) return new RateCounter(now, 1);
            return new RateCounter(old.windowStarted(), old.count() + 1);
        });
        if (result.count() > IP_MAX_REQUESTS) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Quá nhiều yêu cầu từ kết nối này. Vui lòng thử lại sau 15 phút.");
        if (IP_COUNTS.size() > 10_000) IP_COUNTS.entrySet().removeIf(e -> now - e.getValue().windowStarted() > IP_WINDOW.toMillis());
    }
    private static String normalize(String email) { return email == null ? "" : email.trim().toLowerCase(Locale.ROOT); }
}
