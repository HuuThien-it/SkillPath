package com.skilldevelopment.auth;

import java.sql.Timestamp;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountStatusService {
    private final UserAccountRepository accounts;
    private final JdbcTemplate jdbc;

    public AccountStatusService(UserAccountRepository accounts, JdbcTemplate jdbc) {
        this.accounts = accounts;
        this.jdbc = jdbc;
    }

    @Transactional
    public AuthModels.UserDto update(long id, boolean active, String actorUsername) {
        UserAccount actor = accounts.findByUsernameIgnoreCase(actorUsername)
                .filter(UserAccount::isActive)
                .filter(user -> user.getRole() == UserRole.ADMIN)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        UserAccount target = accounts.findLockedById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));

        boolean previous = target.isActive();
        if (target.changeActive(active)) {
            jdbc.update("""
                    INSERT INTO account_status_audit
                        (actor_id, account_id, previous_active, new_active, changed_at)
                    VALUES (?, ?, ?, ?, ?)
                    """, actor.getId(), target.getId(), previous, active, Timestamp.from(Instant.now()));
        }
        return AuthModels.UserDto.from(target);
    }
}
