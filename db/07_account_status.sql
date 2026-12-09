-- Apply once to existing SkillPath schemas as the migration account.
USE skill_development_db;

ALTER TABLE user_accounts
    ADD COLUMN session_version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE account_status_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    previous_active BOOLEAN NOT NULL,
    new_active BOOLEAN NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_account_status_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_account_status_target FOREIGN KEY (account_id) REFERENCES user_accounts(id),
    INDEX idx_account_status_history (account_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT INSERT ON skill_development_db.account_status_audit TO 'skill_app'@'localhost';
