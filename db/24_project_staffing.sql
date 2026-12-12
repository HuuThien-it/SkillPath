-- Apply once after 23 on the selected SkillPath schema.
CREATE TABLE staffing_projects (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    department_id BIGINT,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    version BIGINT NOT NULL DEFAULT 0,
    CHECK (ends_on >= starts_on),
    CHECK (status IN ('DRAFT','OPEN','IN_PROGRESS','COMPLETED','CANCELLED')),
    FOREIGN KEY (department_id) REFERENCES departments(id),
    INDEX (status, published, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    seats INT NOT NULL CHECK (seats BETWEEN 1 AND 500),
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    recruiting BOOLEAN NOT NULL,
    template_position_id BIGINT,
    version BIGINT NOT NULL DEFAULT 0,
    CHECK (ends_on >= starts_on),
    FOREIGN KEY (project_id) REFERENCES staffing_projects(id),
    FOREIGN KEY (template_position_id) REFERENCES job_positions(id),
    UNIQUE (project_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_requirements (
    role_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    minimum_level INT NOT NULL CHECK (minimum_level BETWEEN 1 AND 5),
    PRIMARY KEY (role_id, skill_id),
    FOREIGN KEY (role_id) REFERENCES staffing_roles(id),
    FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_shortlist (
    role_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    added_by BIGINT NOT NULL,
    added_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (role_id, employee_id),
    FOREIGN KEY (role_id) REFERENCES staffing_roles(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (added_by) REFERENCES user_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_proposals (
    role_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    manager_id BIGINT NOT NULL,
    proposed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (role_id, employee_id, manager_id),
    FOREIGN KEY (role_id) REFERENCES staffing_roles(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (manager_id) REFERENCES user_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_assignments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    role_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    allocation INT NOT NULL CHECK (allocation BETWEEN 1 AND 100),
    status VARCHAR(12) NOT NULL,
    actual_end DATE,
    assigned_by BIGINT NOT NULL,
    assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    version BIGINT NOT NULL DEFAULT 0,
    reserved_employee BIGINT GENERATED ALWAYS AS (CASE WHEN status <> 'CANCELLED' THEN employee_id END) STORED,
    UNIQUE (role_id, reserved_employee),
    CHECK (ends_on >= starts_on),
    CHECK (status IN ('ACTIVE','COMPLETED','CANCELLED')),
    CHECK ((status = 'COMPLETED' AND actual_end BETWEEN starts_on AND ends_on AND actual_end IS NOT NULL)
           OR (status IN ('ACTIVE','CANCELLED') AND actual_end IS NULL)),
    FOREIGN KEY (role_id) REFERENCES staffing_roles(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (assigned_by) REFERENCES user_accounts(id),
    INDEX (employee_id, status, starts_on, ends_on),
    INDEX (role_id, status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staffing_assignment_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    assignment_id BIGINT NOT NULL,
    actor_id BIGINT NOT NULL,
    recorded_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    action VARCHAR(20) NOT NULL,
    reason VARCHAR(600),
    before_state JSON,
    after_state JSON NOT NULL,
    matching JSON,
    FOREIGN KEY (assignment_id) REFERENCES staffing_assignments(id),
    FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    INDEX (assignment_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Immutable system history, keyed by assignment. Self-declared projects retain their own IDs and table.
CREATE TABLE staffing_project_history (
    assignment_id BIGINT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    project_name VARCHAR(150) NOT NULL,
    role_name VARCHAR(120) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    started_on DATE NOT NULL,
    ended_on DATE NOT NULL,
    FOREIGN KEY (assignment_id) REFERENCES staffing_assignments(id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    INDEX (employee_id, started_on, assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.staffing_projects TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.staffing_roles TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON skill_development_db.staffing_requirements TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON skill_development_db.staffing_shortlist TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.staffing_proposals TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.staffing_assignments TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.staffing_assignment_events TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.staffing_project_history TO 'skill_app'@'localhost';
