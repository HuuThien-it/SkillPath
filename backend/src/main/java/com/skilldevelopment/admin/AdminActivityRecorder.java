package com.skilldevelopment.admin;

import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.notification.NotificationOutbox;
import com.skilldevelopment.notification.NotificationOutbox.Kind;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class AdminActivityRecorder {
    public enum AccountAction { ACCOUNT_CREATED, ACCOUNT_UPDATED, SESSIONS_REVOKED }

    private final JdbcTemplate db;

    private final NotificationOutbox notifications;

    public AdminActivityRecorder(JdbcTemplate db, NotificationOutbox notifications) {
        this.db = db;
        this.notifications = notifications;
    }

    public void account(AccountAction action, UserAccount actor, UserAccount target, String before, String after) {
        db.update("""
                INSERT INTO admin_account_activity (actor_id, account_id, action, previous_value, new_value, changed_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, actor.getId(), target.getId(), action.name(), before, after);
        if (action == AccountAction.SESSIONS_REVOKED) {
            notifications.accountEvent(Kind.SECURITY_SESSIONS_REVOKED, target.getId(), after);
        }
    }

    public record Scope(long employeeId, long managerId) {}

    public List<Scope> currentScope(long accountId) {
        return db.query("""
                SELECT employee_id,manager_id FROM manager_employee_scope
                WHERE employee_id=? OR manager_id=? ORDER BY employee_id
                """, (row, index) -> new Scope(row.getLong("employee_id"), row.getLong("manager_id")),
                accountId, accountId);
    }

    public void notifyRestoredScope(long accountId, List<Scope> before) {
        String occurrence = UUID.randomUUID().toString();
        var previous = new java.util.HashSet<>(before);
        for (Scope scope : currentScope(accountId)) {
            if (!previous.contains(scope)) notifications.queueManagerHandover(scope.employeeId(), occurrence);
        }
    }

    public void assignment(UserAccount actor, long employeeId, Long previousManager, long newManager) {
        db.update("""
                INSERT INTO manager_assignment_audit
                    (actor_id, employee_id, previous_manager_id, new_manager_id, changed_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, actor.getId(), employeeId, previousManager, newManager);
        String occurrence = UUID.randomUUID().toString();
        notifications.queueManagerHandover(employeeId, occurrence);
        notifications.accountEvent(Kind.ORG_MANAGER_CHANGED, employeeId, occurrence);
        notifications.accountEvent(Kind.ORG_MANAGER_RESPONSIBILITY, newManager, occurrence);
        if (previousManager != null) {
            notifications.accountEvent(Kind.ORG_MANAGER_RESPONSIBILITY, previousManager, occurrence);
        }
    }
}
