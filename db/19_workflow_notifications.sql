-- Apply to the selected SkillPath schema after migration 18.
CREATE TABLE notification_outbox (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_key VARCHAR(100) NOT NULL UNIQUE,
    kind VARCHAR(30) NOT NULL,
    recipient_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    subject_id BIGINT NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    available_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    lease_until DATETIME(6),
    processed_at DATETIME(6),
    FOREIGN KEY (recipient_id) REFERENCES user_accounts(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    INDEX idx_notification_due (status, available_at, id),
    INDEX idx_notification_expired (status, lease_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_delivery_errors (
    notification_id BIGINT NOT NULL,
    attempt INT NOT NULL,
    occurred_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    error_code VARCHAR(30) NOT NULL,
    PRIMARY KEY (notification_id, attempt),
    FOREIGN KEY (notification_id) REFERENCES notification_outbox(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.notification_outbox TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.notification_delivery_errors TO 'skill_app'@'localhost';
