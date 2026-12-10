USE skill_development_db;

CREATE TABLE job_positions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(500) NULL,
    active BOOLEAN NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE position_skill_requirements (
    position_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    required_level INT NOT NULL CHECK (required_level BETWEEN 1 AND 5),
    PRIMARY KEY (position_id, skill_id),
    FOREIGN KEY (position_id) REFERENCES job_positions(id),
    FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE ON skill_development_db.job_positions TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, DELETE ON skill_development_db.position_skill_requirements TO 'skill_app'@'localhost';
