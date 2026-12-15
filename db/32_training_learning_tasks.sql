-- Apply after 31, only to the intended schema. No fabricated learning paths for old enrollments.
CREATE TABLE training_learning_tasks (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id BIGINT NOT NULL,
    sequence_no INT NOT NULL CHECK (sequence_no BETWEEN 1 AND 12),
    title VARCHAR(150) NOT NULL,
    objective VARCHAR(500) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    result_text VARCHAR(2000),
    evidence_url VARCHAR(500),
    review_reason VARCHAR(500),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_training_task_enrollment FOREIGN KEY (enrollment_id) REFERENCES training_enrollments(id),
    CONSTRAINT chk_training_task_status CHECK (status IN ('PENDING','SUBMITTED','ACCEPTED','RETURNED')),
    CONSTRAINT chk_training_task_result CHECK (status='PENDING' OR result_text IS NOT NULL),
    UNIQUE KEY uq_training_task_order (enrollment_id,sequence_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE training_task_history (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    task_id BIGINT NOT NULL,
    actor_id BIGINT NOT NULL,
    previous_status VARCHAR(16) NOT NULL,
    new_status VARCHAR(16) NOT NULL,
    result_text VARCHAR(2000),
    evidence_url VARCHAR(500),
    reason VARCHAR(500),
    occurred_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_training_task_event_task FOREIGN KEY (task_id) REFERENCES training_learning_tasks(id),
    CONSTRAINT fk_training_task_event_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    INDEX idx_training_task_event (task_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.training_learning_tasks TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.training_task_history TO 'skill_app'@'localhost';
