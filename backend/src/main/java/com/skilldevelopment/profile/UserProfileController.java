package com.skilldevelopment.profile;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Current user's editable profile. Never accepts a userId, role or username from the client. */
@RestController
@RequestMapping("/api/profile")
public class UserProfileController {
    private final JdbcTemplate jdbc;
    private final UserAccountRepository users;
    private final PasswordEncoder passwordEncoder;

    public UserProfileController(JdbcTemplate jdbc, UserAccountRepository users,
                                 PasswordEncoder passwordEncoder) {
        this.jdbc = jdbc;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    public record ProfileView(
            long id, String username, String fullName, String role, boolean active,
            String email, String phone, String location, String bio) { }

    public record UpdateProfile(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @Email @Size(max = 160) String email,
            @Size(max = 32) String phone,
            @Size(max = 140) String location,
            @Size(max = 600) String bio,
            String currentPassword) { }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    public ProfileView me(@AuthenticationPrincipal Jwt jwt) {
        return readFor(jwt);
    }

    @PutMapping("/me")
    @Transactional
    public ProfileView save(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfile input) {
        ProfileView existing = readFor(jwt);
        String fullName = input.fullName().trim();
        if (fullName.length() < 2 || fullName.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ tên phải có từ 2 đến 120 ký tự.");
        }
        String email = normalizeEmail(input.email());
        boolean emailChanged = !email.equals(normalizeEmail(existing.email()));
        if (emailChanged) {
            // Require the SkillPath password before activating a new federated login email.
            UserAccount account = users.findById(existing.id())
                    .filter(UserAccount::isActive)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                            "Tài khoản không hoạt động."));
            if (input.currentPassword() == null || input.currentPassword().isBlank()
                    || !passwordEncoder.matches(input.currentPassword(), account.getPasswordHash())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Để thay đổi email dùng cho Google Login, hãy nhập đúng mật khẩu SkillPath hiện tại.");
            }
            if (!email.isBlank()) {
                Integer duplicates = jdbc.queryForObject("""
                    SELECT COUNT(*) FROM user_profiles
                    WHERE LOWER(TRIM(email)) = ? AND user_id <> ?
                    """, Integer.class, email, existing.id());
                if (duplicates != null && duplicates > 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Email đã được một tài khoản SkillPath khác sử dụng.");
                }
            }
        }
        jdbc.update("UPDATE user_accounts SET full_name = ? WHERE id = ? AND active = 1",
                fullName, existing.id());
        try {
            jdbc.update("""
                    INSERT INTO user_profiles (user_id, email, phone, location, bio)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE email = VALUES(email), phone = VALUES(phone),
                      location = VALUES(location), bio = VALUES(bio)
                    """, existing.id(), email.isBlank() ? null : email,
                    clean(input.phone()), clean(input.location()), clean(input.bio()));
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Email đã tồn tại hoặc thông tin hồ sơ trùng lặp.");
        }
        if (emailChanged) {
            // Clear old stable Google identity; next Google login with the new email
            // will automatically bind the correct sub. Requires migration 14 GRANT DELETE.
            jdbc.update("DELETE FROM google_login_links WHERE user_id = ?", existing.id());
        }
        return readFor(jwt);
    }

    private ProfileView readFor(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null || jwt.getSubject().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập không hợp lệ.");
        }
        var found = jdbc.query("""
                SELECT u.id, u.username, u.full_name, u.role, u.active,
                       COALESCE(p.email, '') AS email,
                       COALESCE(p.phone, '') AS phone,
                       COALESCE(p.location, '') AS location,
                       COALESCE(p.bio, '') AS bio
                FROM user_accounts u LEFT JOIN user_profiles p ON p.user_id = u.id
                WHERE LOWER(u.username) = LOWER(?) AND u.active = 1
                """, (rs, n) -> new ProfileView(rs.getLong("id"), rs.getString("username"),
                rs.getString("full_name"), rs.getString("role"), rs.getBoolean("active"),
                rs.getString("email"), rs.getString("phone"), rs.getString("location"),
                rs.getString("bio")), jwt.getSubject());
        if (found.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không hoạt động.");
        }
        return found.get(0);
    }

    private static String normalizeEmail(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
    private static String clean(String value) {
        return value == null || value.trim().isEmpty() ? null : value.trim();
    }
}
