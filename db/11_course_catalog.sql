USE skill_development_db;
CREATE TABLE employee_current_positions (
    employee_id BIGINT PRIMARY KEY,
    position_id BIGINT NOT NULL,
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (position_id) REFERENCES job_positions(id)
);
CREATE TABLE skill_courses (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    skill_id BIGINT NOT NULL,
    target_level INT NOT NULL CHECK (target_level BETWEEN 1 AND 5),
    title VARCHAR(150) NOT NULL,
    resource_url VARCHAR(500),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (skill_id) REFERENCES skills(id),
    INDEX (skill_id, target_level, active)
);
GRANT SELECT, INSERT, UPDATE ON skill_development_db.employee_current_positions TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.skill_courses TO 'skill_app'@'localhost';
