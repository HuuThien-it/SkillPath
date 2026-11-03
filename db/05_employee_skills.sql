-- PHASE 4: Employee skill profile and update requests (UC-02, UC-03, FR-05).
-- Run once in MySQL Workbench AS ROOT before restarting Spring Boot.
-- Non-destructive: does NOT modify or delete existing skills/user_accounts rows.
USE skill_development_db;

CREATE TABLE IF NOT EXISTS employee_skills (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    level INT NOT NULL,
    confirmed_at DATETIME(6) NOT NULL,
    CONSTRAINT uq_employee_skill UNIQUE (employee_id, skill_id),
    CONSTRAINT fk_employee_skills_employee FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_employee_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT ck_employee_skills_level CHECK (level BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skill_update_requests (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    self_level INT NOT NULL,
    experience VARCHAR(500),
    evidence_url VARCHAR(500),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_MANAGER',
    submitted_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_skill_requests_employee FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_skill_requests_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT ck_skill_requests_level CHECK (self_level BETWEEN 1 AND 5),
    CONSTRAINT ck_skill_requests_status CHECK (status IN ('PENDING_MANAGER','APPROVED_MANAGER','REJECTED','CONFIRMED_HR')),
    INDEX idx_skill_requests_employee (employee_id, submitted_at),
    INDEX idx_skill_requests_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT ON skill_development_db.employee_skills TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.skill_update_requests TO 'skill_app'@'localhost';

SHOW GRANTS FOR 'skill_app'@'localhost';
SELECT COUNT(*) AS number_of_requests FROM skill_update_requests;
