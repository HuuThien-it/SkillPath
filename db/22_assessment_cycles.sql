-- Apply after migration 21. Membership is captured at cycle creation.
CREATE TABLE assessment_cycles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    CHECK (ends_on >= starts_on),
    created_by BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (created_by) REFERENCES user_accounts(id),
    UNIQUE (name, starts_on, ends_on),
    INDEX (ends_on, starts_on, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assessment_cycle_departments (
    cycle_id BIGINT NOT NULL,
    department_id BIGINT NOT NULL,
    PRIMARY KEY (cycle_id, department_id),
    FOREIGN KEY (cycle_id) REFERENCES assessment_cycles(id),
    FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assessment_cycle_members (
    cycle_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    PRIMARY KEY (cycle_id, employee_id),
    FOREIGN KEY (cycle_id) REFERENCES assessment_cycles(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    INDEX (employee_id, cycle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE assessment_cycle_reviews (
    cycle_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    reviewer_id BIGINT NOT NULL,
    evaluated_level INT NOT NULL CHECK (evaluated_level BETWEEN 1 AND 5),
    review_comment VARCHAR(500),
    reviewed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (cycle_id, employee_id, skill_id),
    FOREIGN KEY (cycle_id, employee_id) REFERENCES assessment_cycle_members(cycle_id, employee_id),
    FOREIGN KEY (skill_id) REFERENCES skills(id),
    FOREIGN KEY (reviewer_id) REFERENCES user_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT ON skill_development_db.assessment_cycles TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.assessment_cycle_departments TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.assessment_cycle_members TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.assessment_cycle_reviews TO 'skill_app'@'localhost';
