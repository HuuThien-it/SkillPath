USE skill_development_db;
CREATE TABLE skill_evidence (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    request_id BIGINT NULL,
    title VARCHAR(150) NOT NULL,
    issuer VARCHAR(150),
    issued_on DATE,
    media_type VARCHAR(32) NOT NULL,
    content MEDIUMBLOB NOT NULL,
    uploaded_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    FOREIGN KEY (skill_id) REFERENCES skills(id),
    FOREIGN KEY (request_id) REFERENCES skill_update_requests(id),
    INDEX (employee_id, uploaded_at),
    INDEX (request_id)
);
GRANT SELECT, INSERT ON skill_development_db.skill_evidence TO 'skill_app'@'localhost';
