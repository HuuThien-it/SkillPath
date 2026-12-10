-- ADMIN V2.2, FR-01/02, UC-15/16 and audit traceability. Apply after 16.
USE skill_development_db;

CREATE TABLE admin_account_activity (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    action VARCHAR(24) NOT NULL,
    previous_value VARCHAR(180) NULL,
    new_value VARCHAR(180) NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_admin_activity_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_admin_activity_account FOREIGN KEY (account_id) REFERENCES user_accounts(id),
    CONSTRAINT ck_admin_activity_action CHECK (action IN ('ACCOUNT_CREATED','ACCOUNT_UPDATED','SESSIONS_REVOKED')),
    INDEX idx_admin_activity_time (changed_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE manager_assignment_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    previous_manager_id BIGINT NULL,
    new_manager_id BIGINT NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_assignment_audit_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_assignment_audit_employee FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_assignment_audit_previous FOREIGN KEY (previous_manager_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_assignment_audit_new FOREIGN KEY (new_manager_id) REFERENCES user_accounts(id),
    INDEX idx_assignment_audit_time (changed_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Read-only projection. Historical V2.1 rows stay in their original audit tables.
CREATE SQL SECURITY INVOKER VIEW admin_activity_log AS
SELECT 'account' AS source, id AS event_id, actor_id, 'ACCOUNT' AS target_type, account_id AS target_id,
       action, previous_value, new_value, changed_at
FROM admin_account_activity
UNION ALL
SELECT 'status', id, actor_id, 'ACCOUNT', account_id, IF(new_active, 'ACCOUNT_UNLOCKED', 'ACCOUNT_LOCKED'),
       IF(previous_active, 'ACTIVE', 'LOCKED'), IF(new_active, 'ACTIVE', 'LOCKED'), changed_at
FROM account_status_audit
UNION ALL
SELECT 'role', id, actor_id, 'ACCOUNT', account_id, 'ROLE_CHANGED', previous_role, new_role, changed_at
FROM account_role_audit
UNION ALL
SELECT 'department', id, actor_id, 'DEPARTMENT', department_id,
       IF(previous_name IS NULL, 'DEPARTMENT_CREATED', 'DEPARTMENT_UPDATED'),
       CONCAT(previous_name, ' · ', IF(previous_active, 'ACTIVE', 'INACTIVE')),
       CONCAT(new_name, ' · ', IF(new_active, 'ACTIVE', 'INACTIVE')), changed_at
FROM department_audit
UNION ALL
SELECT 'membership', h.id, h.actor_id, 'ACCOUNT', h.account_id, 'DEPARTMENT_MOVED',
       previous_department.code, new_department.code, h.changed_at
FROM department_membership_audit h
LEFT JOIN departments previous_department ON previous_department.id = h.previous_department_id
JOIN departments new_department ON new_department.id = h.new_department_id
UNION ALL
SELECT 'assignment', h.id, h.actor_id, 'ACCOUNT', h.employee_id,
       IF(h.previous_manager_id IS NULL, 'MANAGER_ASSIGNED', 'MANAGER_CHANGED'),
       previous_manager.username, new_manager.username, h.changed_at
FROM manager_assignment_audit h
LEFT JOIN user_accounts previous_manager ON previous_manager.id = h.previous_manager_id
JOIN user_accounts new_manager ON new_manager.id = h.new_manager_id;

GRANT SELECT ON skill_development_db.account_status_audit TO 'skill_app'@'localhost';
GRANT SELECT ON skill_development_db.account_role_audit TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.admin_account_activity TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.manager_assignment_audit TO 'skill_app'@'localhost';
GRANT SELECT ON skill_development_db.admin_activity_log TO 'skill_app'@'localhost';
