-- Apply after migration 22. Taxonomy keys and numeric levels remain stable.
CREATE TABLE skill_taxonomy_descriptions (
    code VARCHAR(20) PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT ck_taxonomy_code CHECK (code IN ('TECHNICAL','SOFT','1','2','3','4','5'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO skill_taxonomy_descriptions (code,label) VALUES
    ('TECHNICAL','Chuyên môn'), ('SOFT','Kỹ năng mềm'),
    ('1','Cấp 1'), ('2','Cấp 2'), ('3','Cấp 3'), ('4','Cấp 4'), ('5','Cấp 5');

CREATE TABLE skill_taxonomy_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL,
    changed_by BIGINT NOT NULL,
    old_label VARCHAR(120) NOT NULL,
    new_label VARCHAR(120) NOT NULL,
    old_description VARCHAR(500) NOT NULL,
    new_description VARCHAR(500) NOT NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (code) REFERENCES skill_taxonomy_descriptions(code),
    FOREIGN KEY (changed_by) REFERENCES user_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT SELECT, UPDATE ON skill_development_db.skill_taxonomy_descriptions TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.skill_taxonomy_audit TO 'skill_app'@'localhost';
