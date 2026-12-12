package com.skilldevelopment.auth;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.stream.LongStream;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AdminAccounts {
    private final UserAccountRepository accounts;

    private final JdbcClient db;

    public AdminAccounts(UserAccountRepository accounts, JdbcClient db) {
        this.accounts = accounts;
        this.db = db;
    }

    public Locked lockForScopeChange(Jwt token, long target) {
        // Serialize with skill submission on each Employee account potentially affected by the change.
        var reports = db.sql("SELECT employee_id FROM employee_manager_assignments WHERE manager_id=:target")
                .param("target", target).query(Long.class).list();
        return lock(token, LongStream.concat(LongStream.of(target), reports.stream().mapToLong(Long::longValue)).toArray());
    }

    // Call inside the write transaction. All account pairs use the same lock order.
    public Locked lock(Jwt token, long... targetIds) {
        long actorId = accounts.findIdByUsername(token.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        Map<Long, UserAccount> locked = new HashMap<>();
        LongStream.concat(LongStream.of(actorId), LongStream.of(targetIds)).distinct().sorted()
                .forEach(id -> accounts.findLockedById(id).ifPresent(account -> locked.put(id, account)));
        UserAccount actor = Optional.ofNullable(locked.get(actorId))
                .filter(account -> account.getRole() == UserRole.ADMIN)
                .filter(account -> AccountSessionValidator.matches(account, token))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        return new Locked(actor, locked);
    }

    public record Locked(UserAccount actor, Map<Long, UserAccount> accounts) {
        public Optional<UserAccount> find(long id) {
            return Optional.ofNullable(accounts.get(id));
        }

        public UserAccount require(long id) {
            return find(id).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        }
    }
}
