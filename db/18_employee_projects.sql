-- Apply once to the selected SkillPath schema after migration 17.
CREATE TABLE employee_projects (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    project_role VARCHAR(120) NOT NULL,
    started_on DATE NOT NULL,
    ended_on DATE,
    description VARCHAR(1000) NOT NULL,
    technologies VARCHAR(300),
    status VARCHAR(20) NOT NULL CHECK (status IN ('ONGOING', 'COMPLETED', 'CANCELLED')),
    outcome VARCHAR(600),
    version BIGINT NOT NULL DEFAULT 0,
    CHECK (ended_on IS NULL OR ended_on >= started_on),
    CHECK ((status = 'ONGOING' AND ended_on IS NULL) OR (status <> 'ONGOING' AND ended_on IS NOT NULL)),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    INDEX (employee_id, started_on, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employee_project_skills (
    project_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    PRIMARY KEY (project_id, skill_id),
    FOREIGN KEY (project_id) REFERENCES employee_projects(id) ON DELETE CASCADE,
    FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE, DELETE ON skill_development_db.employee_projects TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON skill_development_db.employee_project_skills TO 'skill_app'@'localhost';
GRANT UPDATE (request_id) ON skill_development_db.skill_evidence TO 'skill_app'@'localhost';
