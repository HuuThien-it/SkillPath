-- SkillPath migration 12: optional self-service user profile.
-- IMPORTANT: This file deliberately has NO USE statement.
-- Run it once against the intended skill_development_db schema ONLY after backup.
-- Does not modify skill history, password hashes, role assignments or approval data.

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id BIGINT NOT NULL,
  email VARCHAR(160) NULL,
  phone VARCHAR(32) NULL,
  location VARCHAR(140) NULL,
  bio VARCHAR(600) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_user_profiles PRIMARY KEY (user_id),
  CONSTRAINT fk_user_profiles_account FOREIGN KEY (user_id)
    REFERENCES user_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Application account receives only the permissions it requires.
-- Adjust account host if your deployment differs from 'localhost'.
GRANT SELECT, INSERT, UPDATE ON skill_development_db.user_profiles TO 'skill_app'@'localhost';
