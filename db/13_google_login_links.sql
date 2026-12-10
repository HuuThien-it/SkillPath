-- Migration 13: Google Identity Services explicit account linking.
-- IMPORTANT: no USE statement. Target database via --database=skill_development_db.
-- DO NOT map accounts by email or create users automatically.
-- Independent of user_profiles / migration 12.

CREATE TABLE IF NOT EXISTS google_login_links (
  user_id BIGINT NOT NULL,
  google_subject VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  linked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_google_login_links PRIMARY KEY (user_id),
  CONSTRAINT uq_google_login_links_subject UNIQUE (google_subject),
  CONSTRAINT fk_google_login_links_user FOREIGN KEY (user_id)
    REFERENCES user_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Match the same local application DB user as previous SkillPath migrations.
GRANT SELECT, INSERT ON skill_development_db.google_login_links TO 'skill_app'@'localhost';
