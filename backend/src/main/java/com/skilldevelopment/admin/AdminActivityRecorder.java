package com.skilldevelopment.admin;

import com.skilldevelopment.auth.UserAccount;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class AdminActivityRecorder {
    public enum AccountAction { ACCOUNT_CREATED, ACCOUNT_UPDATED, SESSIONS_REVOKED }

    private final JdbcTemplate db;

    public AdminActivityRecorder(JdbcTemplate db) {
        this.db = db;
    }

    public void account(AccountAction action, UserAccount actor, UserAccount target, String before, String after) {
        db.update("""
                INSERT INTO admin_account_activity (actor_id, account_id, action, previous_value, new_value, changed_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, actor.getId(), target.getId(), action.name(), before, after);
    }

    public void assignment(UserAccount actor, long employeeId, Long previousManager, long newManager) {
        db.update("""
                INSERT INTO manager_assignment_audit
                    (actor_id, employee_id, previous_manager_id, new_manager_id, changed_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, actor.getId(), employeeId, previousManager, newManager);
    }
}
