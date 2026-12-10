USE skill_development_db;

CREATE TABLE career_roadmaps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    position_id BIGINT NOT NULL,
    position_name VARCHAR(120) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_roadmap_target (employee_id, position_id),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (position_id) REFERENCES job_positions(id)
) ENGINE=InnoDB;

CREATE TABLE career_roadmap_steps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    roadmap_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    skill_name VARCHAR(150) NOT NULL,
    baseline_level INT NOT NULL CHECK (baseline_level BETWEEN 0 AND 5),
    target_level INT NOT NULL CHECK (target_level BETWEEN 1 AND 5),
    progress INT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    version BIGINT NOT NULL DEFAULT 0,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_roadmap_skill (roadmap_id, skill_id),
    FOREIGN KEY (roadmap_id) REFERENCES career_roadmaps(id),
    FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB;

CREATE TABLE career_roadmap_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    step_id BIGINT NOT NULL,
    actor_id BIGINT NOT NULL,
    previous_progress INT NOT NULL,
    progress INT NOT NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (step_id) REFERENCES career_roadmap_steps(id),
    FOREIGN KEY (actor_id) REFERENCES user_accounts(id)
) ENGINE=InnoDB;

GRANT SELECT, INSERT ON skill_development_db.career_roadmaps TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.career_roadmap_steps TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.career_roadmap_history TO 'skill_app'@'localhost';
