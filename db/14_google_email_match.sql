-- Migration 14: secure, unique email bootstrap for Google Sign-In.
-- No USE, DROP, DELETE or UPDATE statements here. Run against skill_development_db explicitly.
-- Existing Google bindings remain, so users already linked do not lose access.

SET @has_email_index = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'user_profiles'
    AND index_name = 'uq_user_profiles_email'
);
SET @create_email_index = IF(@has_email_index = 0,
  'ALTER TABLE user_profiles ADD UNIQUE INDEX uq_user_profiles_email (email)',
  'SELECT ''Email unique index already exists'' AS status');
PREPARE migration14_stmt FROM @create_email_index;
EXECUTE migration14_stmt;
DEALLOCATE PREPARE migration14_stmt;

-- Enables clearing old Google sub when the account holder changes email after password re-auth.
GRANT DELETE ON skill_development_db.google_login_links TO 'skill_app'@'localhost';
