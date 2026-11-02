package com.skilldevelopment.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Chỉ bật tại local lần đầu, không có mật khẩu mặc định được đóng gói. */
@Component
@ConditionalOnProperty(name = "app.seed-admin", havingValue = "true")
public class AdminBootstrap implements CommandLineRunner {
    private final UserAccountRepository repository;
    private final PasswordEncoder encoder;
    private final String username;
    private final String password;

    public AdminBootstrap(UserAccountRepository repository, PasswordEncoder encoder,
            @Value("${app.seed-admin-username}") String username,
            @Value("${app.seed-admin-password}") String password) {
        this.repository = repository;
        this.encoder = encoder;
        this.username = username;
        this.password = password;
    }

    @Override
    public void run(String... args) {
        if (repository.count() != 0) return;
        if (!username.matches("[a-zA-Z0-9._-]{3,50}") || password.length() < 12) {
            throw new IllegalStateException("Tạo Admin: tên đăng nhập 3-50 ký tự và mật khẩu tối thiểu 12 ký tự");
        }
        repository.save(new UserAccount(username.toLowerCase(java.util.Locale.ROOT),
                encoder.encode(password), "Quản trị hệ thống", UserRole.ADMIN));
        System.out.println("[SkillPath] Đã tạo Admin ban đầu. Hãy tắt SKILL_SEED_ADMIN_ENABLED.");
    }
}
