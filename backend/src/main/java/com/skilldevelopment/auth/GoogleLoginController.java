package com.skilldevelopment.auth;

import com.skilldevelopment.auth.AuthModels.LoginResponse;
import com.skilldevelopment.auth.AuthModels.UserDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Google login without a manual linking button:
 * 1. Verify the signed Google ID token (issuer, audience, email_verified, exp).
 * 2. Look for an existing stable Google subject binding.
 * 3. On first login, resolve exactly ONE active local account by its saved email,
 *    then bind Google's immutable sub in google_login_links.
 * No accounts or roles are created from Google claims.
 */
@RestController
@RequestMapping("/api/auth")
public class GoogleLoginController {
    private static final Set<String> GOOGLE_ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");
    private static final String GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";

    private final String clientId;
    private final JwtDecoder googleDecoder;
    private final JdbcTemplate jdbc;
    private final UserAccountRepository users;
    private final JwtTokenService skillPathTokens;

    public GoogleLoginController(
            @Value("${GOOGLE_WEB_CLIENT_ID:}") String clientId,
            JdbcTemplate jdbc,
            UserAccountRepository users,
            JwtTokenService skillPathTokens) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.googleDecoder = NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWKS).build();
        this.jdbc = jdbc;
        this.users = users;
        this.skillPathTokens = skillPathTokens;
    }

    public record GoogleConfig(boolean enabled, String clientId) { }
    public record GoogleTokenRequest(@NotBlank String idToken) { }

    @GetMapping("/google/config")
    public GoogleConfig config() {
        return new GoogleConfig(!clientId.isBlank(), clientId);
    }

    @PostMapping("/google")
    @Transactional
    public LoginResponse signIn(@Valid @RequestBody GoogleTokenRequest input) {
        Jwt google = verifyGoogleIdToken(input.idToken());
        String googleSubject = google.getSubject();
        String email = normalized(google.getClaimAsString("email"));
        if (googleSubject.length() > 255 || email.length() > 160 || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Danh tính Google không hợp lệ.");
        }
        // Google is authoritative for consumer Gmail and Workspace accounts whose hd
        // exactly matches the email domain. Other third-party email domains are refused.
        String domain = email.substring(email.lastIndexOf('@') + 1);
        String hd = normalized(google.getClaimAsString("hd"));
        if (!"gmail.com".equals(domain) && !domain.equals(hd)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Chỉ hỗ trợ Gmail hoặc email Google Workspace do Google xác minh.");
        }

        List<Long> subjectMatches = jdbc.query(
                "SELECT user_id FROM google_login_links WHERE google_subject = ?",
                (rs, n) -> rs.getLong(1), googleSubject);
        final Long userId;
        if (!subjectMatches.isEmpty()) {
            userId = subjectMatches.get(0);
        } else {
            // Acquire a row lock to serialize first-use binding for the same profile.
            List<Long> matchingAccounts = jdbc.query("""
                    SELECT p.user_id
                      FROM user_profiles p
                      JOIN user_accounts u ON u.id = p.user_id
                     WHERE LOWER(TRIM(p.email)) = ? AND u.active = 1
                     FOR UPDATE
                    """, (rs, n) -> rs.getLong(1), email);
            if (matchingAccounts.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Không có tài khoản SkillPath hoạt động với email Google này. Hãy đăng nhập bằng mật khẩu và lưu đúng email trong Hồ sơ cá nhân.");
            }
            if (matchingAccounts.size() != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Email đang được sử dụng bởi nhiều hồ sơ. Liên hệ Admin để xử lý.");
            }
            userId = matchingAccounts.get(0);
            List<String> otherSubjects = jdbc.query(
                    "SELECT google_subject FROM google_login_links WHERE user_id = ?",
                    (rs, n) -> rs.getString(1), userId);
            if (!otherSubjects.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Tài khoản này đã được xác thực bởi một Google khác. Hãy đăng nhập bằng mật khẩu để kiểm tra email hồ sơ.");
            }
            try {
                jdbc.update("INSERT INTO google_login_links (user_id, google_subject) VALUES (?, ?)",
                        userId, googleSubject);
            } catch (DataIntegrityViolationException ex) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Có đăng nhập Google đồng thời. Hãy thử lại một lần nữa.");
            }
        }

        // A changed/cleared profile email immediately invalidates old Google bindings.
        List<String> currentEmails = jdbc.query(
                "SELECT email FROM user_profiles WHERE user_id = ?",
                (rs, n) -> rs.getString(1), userId);
        if (currentEmails.isEmpty() || !email.equals(normalized(currentEmails.get(0)))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Email Google không trùng với email đang lưu trong Hồ sơ cá nhân.");
        }
        UserAccount account = users.findById(userId)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tài khoản SkillPath không còn hoạt động."));
        return new LoginResponse(skillPathTokens.create(account), "Bearer", UserDto.from(account));
    }

    private Jwt verifyGoogleIdToken(String credential) {
        if (clientId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "GOOGLE_WEB_CLIENT_ID chưa được cấu hình.");
        }
        if (credential == null || credential.isBlank() || credential.length() > 10000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Google credential không hợp lệ.");
        }
        final Jwt token;
        try {
            token = googleDecoder.decode(credential);
        } catch (JwtException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác minh được Google ID token.");
        }
        String issuer = token.getIssuer() == null ? "" : token.getIssuer().toString();
        if (!GOOGLE_ISSUERS.contains(issuer)
                || !token.getAudience().contains(clientId)
                || token.getAudience().size() != 1
                || token.getSubject() == null || token.getSubject().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Google ID token sai ứng dụng hoặc nhà phát hành.");
        }
        String azp = token.getClaimAsString("azp");
        if (azp != null && !azp.equals(clientId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Google ID token sai authorized party.");
        }
        Object emailVerified = token.getClaims().get("email_verified");
        if (!(Boolean.TRUE.equals(emailVerified)
                || "true".equalsIgnoreCase(String.valueOf(emailVerified)))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Google chưa xác minh địa chỉ email.");
        }
        return token;
    }

    private static String normalized(String input) {
        return input == null ? "" : input.trim().toLowerCase(Locale.ROOT);
    }
}
