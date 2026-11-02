-- GIAI DOAN 3 - Authentication & Role Based Access Control
-- Chạy 1 lần trên MySQL Workbench bằng tài khoản quản trị (root).
-- Không xóa các bảng skills hoặc các dữ liệu đang có.
USE skill_development_db;

CREATE TABLE IF NOT EXISTS user_accounts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    CONSTRAINT uq_user_accounts_username UNIQUE (username),
    CONSTRAINT ck_user_accounts_role CHECK (role IN ('ADMIN','HR','MANAGER','EMPLOYEE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tài khoản skill_app đã có; chỉ mở quyền tối thiểu theo nghiệp vụ.
GRANT SELECT, INSERT, UPDATE ON skill_development_db.user_accounts TO 'skill_app'@'localhost';
SHOW GRANTS FOR 'skill_app'@'localhost';
SELECT COUNT(*) AS number_of_users FROM user_accounts;
