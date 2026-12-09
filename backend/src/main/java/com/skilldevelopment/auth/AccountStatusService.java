package com.skilldevelopment.auth;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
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
    public AuthModels.UserDto update(long id, boolean active, Jwt token) {
        long actorId = accounts.findIdByUsername(token.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        if (actorId == id && !active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể tự khóa tài khoản Admin");
        }

        // Both operations in an Admin-to-Admin race acquire the same rows in the same order.
        long firstId = Math.min(actorId, id);
        long secondId = Math.max(actorId, id);
        Optional<UserAccount> first = accounts.findLockedById(firstId);
        Optional<UserAccount> second = firstId == secondId ? first : accounts.findLockedById(secondId);
        UserAccount actor = (actorId == firstId ? first : second)
                .filter(user -> user.getRole() == UserRole.ADMIN)
                .filter(user -> AccountSessionValidator.matches(user, token))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        UserAccount target = (id == firstId ? first : second)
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
