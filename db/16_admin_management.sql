-- FR-01, FR-02, C-03, UC-15/16. Apply once after db/15 as the migration account.
USE skill_development_db;

CREATE TABLE departments (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_department_code UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE user_accounts
    ADD COLUMN department_id BIGINT NULL,
    ADD INDEX idx_account_department (department_id),
    ADD CONSTRAINT fk_account_department FOREIGN KEY (department_id) REFERENCES departments(id);

CREATE TABLE account_role_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    previous_role VARCHAR(20) NOT NULL,
    new_role VARCHAR(20) NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_role_audit_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_role_audit_subject FOREIGN KEY (account_id) REFERENCES user_accounts(id),
    INDEX idx_role_audit_history (account_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE department_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    department_id BIGINT NOT NULL,
    actor_id BIGINT NOT NULL,
    previous_name VARCHAR(120) NULL,
    new_name VARCHAR(120) NOT NULL,
    previous_active BOOLEAN NULL,
    new_active BOOLEAN NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_dept_audit_department FOREIGN KEY (department_id) REFERENCES departments(id),
    CONSTRAINT fk_dept_audit_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    INDEX idx_dept_audit_history (department_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE department_membership_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    previous_department_id BIGINT NULL,
    new_department_id BIGINT NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_membership_audit_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_membership_audit_account FOREIGN KEY (account_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_membership_audit_previous FOREIGN KEY (previous_department_id) REFERENCES departments(id),
    CONSTRAINT fk_membership_audit_new FOREIGN KEY (new_department_id) REFERENCES departments(id),
    INDEX idx_membership_previous (previous_department_id, id),
    INDEX idx_membership_new (new_department_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Existing direct assignments between two unclassified accounts remain valid groups.
-- The underlying assignment stays intact when a role, status or department makes it ineligible.
CREATE SQL SECURITY INVOKER VIEW manager_employee_scope AS
SELECT a.employee_id, a.manager_id
FROM employee_manager_assignments a
JOIN user_accounts e ON e.id = a.employee_id AND e.active = 1 AND e.role = 'EMPLOYEE'
JOIN user_accounts m ON m.id = a.manager_id AND m.active = 1 AND m.role = 'MANAGER'
LEFT JOIN departments d ON d.id = e.department_id AND d.active = 1
WHERE (e.department_id IS NULL AND m.department_id IS NULL)
   OR (d.id IS NOT NULL AND d.id = m.department_id);

GRANT SELECT, INSERT, UPDATE ON skill_development_db.departments TO 'skill_app'@'localhost';
GRANT INSERT ON skill_development_db.account_role_audit TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.department_audit TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.department_membership_audit TO 'skill_app'@'localhost';
GRANT SELECT ON skill_development_db.manager_employee_scope TO 'skill_app'@'localhost';
