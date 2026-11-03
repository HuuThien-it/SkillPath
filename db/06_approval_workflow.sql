-- PHASE 5: Quan ly phe duyet ky nang theo Manager -> HR.
-- Chay tren MySQL Workbench bang root, sau Phase 4 (db/05_employee_skills.sql).
-- Co the chay lai: CREATE TABLE IF NOT EXISTS + GRANT khong xoa du lieu.
USE skill_development_db;

-- Phan cong 01 Manager truc tiep cho moi Employee (neu can thay doi, Admin cap nhat).
CREATE TABLE IF NOT EXISTS employee_manager_assignments (
    employee_id BIGINT NOT NULL,
    manager_id BIGINT NOT NULL,
    assigned_by BIGINT NOT NULL,
    assigned_at DATETIME(6) NOT NULL,
    PRIMARY KEY (employee_id),
    CONSTRAINT fk_assignment_employee FOREIGN KEY (employee_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_assignment_manager FOREIGN KEY (manager_id) REFERENCES user_accounts(id),
    CONSTRAINT fk_assignment_admin FOREIGN KEY (assigned_by) REFERENCES user_accounts(id),
    CONSTRAINT ck_assignment_distinct CHECK (employee_id <> manager_id),
    INDEX idx_assignment_manager (manager_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Review log bat bien theo giai doan. Chi co 1 quyet dinh/yeu cau/giai doan.
CREATE TABLE IF NOT EXISTS skill_request_reviews (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    request_id BIGINT NOT NULL,
    reviewer_id BIGINT NOT NULL,
    stage VARCHAR(10) NOT NULL,
    decision VARCHAR(12) NOT NULL,
    evaluated_level INT NULL,
    review_comment VARCHAR(500) NULL,
    reviewed_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_review_request FOREIGN KEY (request_id) REFERENCES skill_update_requests(id),
    CONSTRAINT fk_review_user FOREIGN KEY (reviewer_id) REFERENCES user_accounts(id),
    CONSTRAINT uq_review_request_stage UNIQUE (request_id, stage),
    CONSTRAINT ck_review_stage CHECK (stage IN ('MANAGER', 'HR')),
    CONSTRAINT ck_review_decision CHECK (decision IN ('APPROVED', 'REJECTED', 'CONFIRMED')),
    CONSTRAINT ck_review_level CHECK (evaluated_level IS NULL OR evaluated_level BETWEEN 1 AND 5),
    INDEX idx_review_request (request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Minimal privileges for Spring Boot account, no DROP/ALTER/GRANT.
GRANT SELECT, INSERT, UPDATE ON skill_development_db.employee_manager_assignments TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.skill_request_reviews TO 'skill_app'@'localhost';
GRANT SELECT, UPDATE ON skill_development_db.skill_update_requests TO 'skill_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON skill_development_db.employee_skills TO 'skill_app'@'localhost';

SHOW TABLES LIKE 'employee_manager_assignments';
SHOW TABLES LIKE 'skill_request_reviews';
SHOW GRANTS FOR 'skill_app'@'localhost';
