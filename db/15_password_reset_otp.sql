-- Apply ONLY to skill_development_db selected by the mysql command line.
-- Adds isolated reset state; no existing account, Google link, or profile changes.
CREATE TABLE IF NOT EXISTS password_reset_requests (
    user_id BIGINT NOT NULL,
    email VARCHAR(160) NOT NULL,
    otp_hash VARCHAR(64) NULL,
    expires_at DATETIME(6) NOT NULL,
    wrong_attempts INT NOT NULL DEFAULT 0,
    verified_at DATETIME(6) NULL,
    token_hash VARCHAR(64) NULL,
    token_expires_at DATETIME(6) NULL,
    sent_at DATETIME(6) NOT NULL,
    window_started DATETIME(6) NOT NULL,
    sent_count INT NOT NULL DEFAULT 1,
    PRIMARY KEY(user_id),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES user_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
GRANT SELECT, INSERT, UPDATE, DELETE ON skill_development_db.password_reset_requests TO 'skill_app'@'localhost';
