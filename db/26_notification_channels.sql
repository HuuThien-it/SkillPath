-- Apply once after 25 on the selected SkillPath schema.
ALTER TABLE notification_outbox
    ADD COLUMN transport VARCHAR(10) NOT NULL DEFAULT 'LEGACY',
    ADD INDEX idx_notification_transport (transport, status, available_at, id);

CREATE TABLE notification_channel_delivery (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notification_id BIGINT NOT NULL,
    channel VARCHAR(6) NOT NULL,
    state VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    publish_attempts INT NOT NULL DEFAULT 0,
    delivery_attempts INT NOT NULL DEFAULT 0,
    available_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    lease_until DATETIME(6) NULL,
    dispatch_token CHAR(36) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    finished_at DATETIME(6) NULL,
    error_code VARCHAR(32) NULL,
    FOREIGN KEY (notification_id) REFERENCES notification_outbox(id),
    UNIQUE (notification_id,channel),
    INDEX idx_channel_due (state,channel,available_at,id),
    INDEX idx_channel_lease (state,lease_until,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE in_app_notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notification_id BIGINT NOT NULL UNIQUE,
    recipient_id BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    read_at DATETIME(6) NULL,
    FOREIGN KEY (notification_id) REFERENCES notification_outbox(id),
    FOREIGN KEY (recipient_id) REFERENCES user_accounts(id),
    INDEX idx_inapp_recipient (recipient_id,id),
    INDEX idx_inapp_unread (recipient_id,read_at,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.notification_channel_delivery TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.in_app_notifications TO 'skill_app'@'localhost';
