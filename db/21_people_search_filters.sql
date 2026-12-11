-- Apply after migration 20. Saved criteria store no employee IDs or search results.
CREATE TABLE people_search_filters (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    owner_id BIGINT NOT NULL,
    label VARCHAR(100) NOT NULL,
    employee_name VARCHAR(120) NOT NULL,
    department VARCHAR(120) NOT NULL,
    job_position VARCHAR(120) NOT NULL,
    skill_id BIGINT,
    min_level INT NOT NULL CHECK (min_level BETWEEN 1 AND 5),
    certificate VARCHAR(150) NOT NULL,
    project VARCHAR(150) NOT NULL,
    technology VARCHAR(150) NOT NULL,
    project_skill_id BIGINT,
    FOREIGN KEY (owner_id) REFERENCES user_accounts(id),
    UNIQUE (owner_id, label)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, INSERT, UPDATE, DELETE ON skill_development_db.people_search_filters TO 'skill_app'@'localhost';
