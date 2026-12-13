-- Apply after migration 29 on the selected SkillPath schema.
CREATE TABLE user_avatars (
    user_id BIGINT NOT NULL,
    image MEDIUMBLOB NOT NULL,
    thumbnail BLOB NOT NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_user_avatars_account FOREIGN KEY (user_id)
        REFERENCES user_accounts(id) ON DELETE CASCADE,
    CONSTRAINT chk_user_avatars_image_size CHECK (OCTET_LENGTH(image) BETWEEN 1 AND 262144),
    CONSTRAINT chk_user_avatars_thumbnail_size CHECK (OCTET_LENGTH(thumbnail) BETWEEN 1 AND 16384)
) ENGINE=InnoDB;

GRANT SELECT, INSERT, UPDATE, DELETE ON skill_development_db.user_avatars TO 'skill_app'@'localhost';
