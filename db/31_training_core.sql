-- Apply after 30. Existing catalog and official skill records are unchanged.
-- For isolated QA, use the selected QA schema and its own grant account.
CREATE TABLE training_enrollments (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    assigned_by BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    course_title VARCHAR(150) NOT NULL,
    skill_name VARCHAR(200) NOT NULL,
    target_level INT NOT NULL CHECK (target_level BETWEEN 1 AND 5),
    resource_url VARCHAR(500),
    due_on DATE,
    status VARCHAR(24) NOT NULL DEFAULT 'ASSIGNED',
    progress INT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    version BIGINT NOT NULL DEFAULT 0 CHECK (version >= 0),
    assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at DATETIME(6),
    active_slot TINYINT GENERATED ALWAYS AS
        (CASE WHEN status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION') THEN 1 ELSE NULL END) STORED,
    CONSTRAINT fk_training_employee FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_training_course FOREIGN KEY (course_id) REFERENCES skill_courses(id),
    CONSTRAINT fk_training_actor FOREIGN KEY (assigned_by) REFERENCES user_accounts(id),
    CONSTRAINT fk_training_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT chk_training_status CHECK (status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION','COMPLETED','CANCELLED')),
    CONSTRAINT chk_training_progress_state CHECK ((status <> 'ASSIGNED' OR progress=0) AND
        (status NOT IN ('PENDING_COMPLETION','COMPLETED') OR progress=100)),
    CONSTRAINT chk_training_completed_at CHECK ((status='COMPLETED') = (completed_at IS NOT NULL)),
    UNIQUE KEY uq_training_active (employee_id,course_id,active_slot),
    INDEX idx_training_state_due (status,due_on,id),
    INDEX idx_training_course (course_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE training_history (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    enrollment_id BIGINT NOT NULL,
    actor_id BIGINT NOT NULL,
    action VARCHAR(24) NOT NULL,
    previous_status VARCHAR(24),
    new_status VARCHAR(24) NOT NULL,
    previous_progress INT,
    new_progress INT NOT NULL CHECK (new_progress BETWEEN 0 AND 100),
    reason VARCHAR(500),
    occurred_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_training_history_enrollment FOREIGN KEY (enrollment_id) REFERENCES training_enrollments(id),
    CONSTRAINT fk_training_history_actor FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    CONSTRAINT chk_training_history_action CHECK (action IN ('ASSIGN','PROGRESS','SUBMIT','CONFIRM','RETURN','CANCEL')),
    INDEX idx_training_history_enrollment (enrollment_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.training_enrollments TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.training_history TO 'skill_app'@'localhost';
