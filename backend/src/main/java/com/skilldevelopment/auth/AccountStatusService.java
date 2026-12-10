package com.skilldevelopment.auth;

import java.sql.Timestamp;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountStatusService {
    private final AdminAccounts adminAccounts;
    private final JdbcTemplate jdbc;

    public AccountStatusService(AdminAccounts adminAccounts, JdbcTemplate jdbc) {
        this.adminAccounts = adminAccounts;
        this.jdbc = jdbc;
    }

    @Transactional
    public AuthModels.UserDto update(long id, boolean active, Jwt token) {
        var locked = adminAccounts.lock(token, id);
        UserAccount target = locked.require(id);
        if (locked.actor().getId().equals(target.getId()) && !active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể tự khóa tài khoản Admin");
        }

        boolean previous = target.isActive();
        if (target.changeActive(active)) {
            jdbc.update("""
                    INSERT INTO account_status_audit
                        (actor_id, account_id, previous_active, new_active, changed_at)
                    VALUES (?, ?, ?, ?, ?)
                    """, locked.actor().getId(), target.getId(), previous, active, Timestamp.from(Instant.now()));
        }
        return AuthModels.UserDto.from(target);
    }
}
