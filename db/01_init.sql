-- SkillPath / MySQL Workbench 8.0
-- Chay toan bo script bang nut lightning (Ctrl+Shift+Enter cho all, hoac nut execute all).
-- Khong xoa, khong thay doi cac CSDL hien co (graduation_management, bth3_product...).
CREATE DATABASE IF NOT EXISTS skill_development_db
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE skill_development_db;

CREATE TABLE IF NOT EXISTS skills (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(20) NOT NULL,
    description VARCHAR(500) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    CONSTRAINT uq_skills_code UNIQUE (code),
    CONSTRAINT ck_skills_category CHECK (category IN ('TECHNICAL', 'SOFT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Co the chay lai: neu code da co, khong chen ban ghi trung.
INSERT INTO skills (code, name, category, description) VALUES
('JAVA', 'Java', 'TECHNICAL', 'Lập trình hướng đối tượng và ứng dụng Java'),
('SPRING', 'Spring Boot', 'TECHNICAL', 'Phát triển REST API với Spring Boot'),
('ANGULAR', 'Angular', 'TECHNICAL', 'Xây dựng giao diện web bằng Angular'),
('MYSQL', 'MySQL', 'TECHNICAL', 'Thiết kế và truy vấn cơ sở dữ liệu'),
('GIT', 'Git', 'TECHNICAL', 'Quản lý phiên bản mã nguồn'),
('COMMUNICATION', 'Giao tiếp', 'SOFT', 'Trao đổi và truyền đạt thông tin'),
('TEAMWORK', 'Làm việc nhóm', 'SOFT', 'Phối hợp và cộng tác hiệu quả'),
('PROBLEM_SOLVING', 'Giải quyết vấn đề', 'SOFT', 'Phân tích tình huống và đề xuất giải pháp')
ON DUPLICATE KEY UPDATE code = VALUES(code);

SELECT id, code, name, category, active FROM skills ORDER BY id;
SELECT COUNT(*) AS total_skills FROM skills;
