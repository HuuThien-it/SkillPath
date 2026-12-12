package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.util.stream.LongStream;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
class StaffingAccess {
    private final JdbcClient db;

    private record Account(long id, String role, boolean active, long sessionVersion) {}

    StaffingAccess(JdbcClient db) { this.db = db; }

    Actor actor(Jwt token) {
        return actor(account(token), token);
    }

    Actor lock(Jwt token, long... employees) {
        long actorId = account(token).id();
        Account lockedActor = null;
        // Lock in AdminAccounts order. The actor only needs a shared lock: changing the
        // Manager touches the previous Manager via the audit foreign key after locking the Employee.
        for (long id : LongStream.concat(LongStream.of(actorId), LongStream.of(employees)).distinct().sorted().toArray()) {
            String lock = id == actorId ? " FOR SHARE" : " FOR UPDATE";
            Account account = db.sql("SELECT id,role,active,session_version FROM user_accounts WHERE id=:id" + lock)
                    .param("id", id).query(Account.class).optional().orElseThrow(StaffingAccess::missing);
            if (id == actorId) lockedActor = account;
        }
        return actor(lockedActor, token);
    }

    void employee(Actor actor, long employee) {
        if (actor.role() == PortalRole.MANAGER && !db.sql("""
                SELECT EXISTS(SELECT 1 FROM manager_employee_scope WHERE employee_id=:employee AND manager_id=:actor)
                """).param("employee", employee).param("actor", actor.id()).query(Boolean.class).single()) {
            throw missing();
        }
        if (!employeeActive(employee)) {
            throw conflict("Tài khoản Employee không còn hoạt động");
        }
    }

    boolean employeeActive(long employee) {
        return db.sql("SELECT active FROM user_accounts WHERE id=:id AND role='EMPLOYEE'")
                .param("id", employee).query(Boolean.class).optional()
                .orElseThrow(() -> conflict("Tài khoản Employee không còn hoạt động"));
    }

    void visible(Actor actor, Project project) {
        if (actor.role() != PortalRole.HR && (!project.published() || !project.status().acceptsStaffing())) throw missing();
    }

    void visible(Actor actor, Project project, Role role) {
        visible(actor, project);
        if (actor.role() != PortalRole.HR && !role.recruiting()) throw missing();
    }

    private Account account(Jwt token) {
        return db.sql("SELECT id,role,active,session_version FROM user_accounts WHERE username=:username")
                .param("username", token.getSubject()).query(Account.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    private Actor actor(Account account, Jwt token) {
        Object version = token.getClaims().getOrDefault("session_version", 0);
        if (account == null || !account.active() || !account.role().equals(token.getClaimAsString("role"))
                || !Long.toString(account.sessionVersion()).equals(version.toString())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return new Actor(account.id(), PortalRole.valueOf(account.role()));
    }

    static void version(Long expected, long actual) {
        if (expected == null) throw bad("Thiếu phiên bản");
        if (expected != actual) throw conflict("Dữ liệu đã thay đổi. Hãy tải lại và thử lại.");
    }

    static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy dữ liệu"); }
    static ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
}
