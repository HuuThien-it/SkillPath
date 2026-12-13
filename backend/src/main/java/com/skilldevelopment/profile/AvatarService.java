package com.skilldevelopment.profile;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AvatarService {
    private final JdbcClient db;

    AvatarService(JdbcClient db) {
        this.db = db;
    }

    record Thumbnail(long id, byte[] image) { }

    byte[] ownImage(String username) {
        return db.sql("""
                SELECT a.image FROM user_avatars a
                JOIN user_accounts u ON u.id=a.user_id
                WHERE u.username=:username AND u.active=1
                """).param("username", username).query((rs, index) -> rs.getBytes(1))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    List<Thumbnail> thumbnails(String username, List<Long> ids) {
        return db.sql("""
                SELECT a.user_id, a.thumbnail
                FROM user_avatars a
                JOIN user_accounts target ON target.id=a.user_id
                JOIN user_accounts viewer ON viewer.username=:username AND viewer.active=1
                WHERE a.user_id IN (:ids) AND (
                    target.id=viewer.id
                    OR viewer.role='ADMIN'
                    OR (viewer.role='HR' AND target.role='EMPLOYEE')
                    OR (viewer.role='MANAGER' AND EXISTS (
                        SELECT 1 FROM manager_employee_scope scope
                        WHERE scope.employee_id=target.id AND scope.manager_id=viewer.id
                    ))
                )
                """).param("username", username).param("ids", ids)
                .query((rs, index) -> new Thumbnail(rs.getLong(1), rs.getBytes(2))).list();
    }

    @Transactional
    public void save(String username, AvatarImage avatar) {
        db.sql("""
                INSERT INTO user_avatars (user_id, image, thumbnail)
                VALUES (:id, :image, :thumbnail) AS incoming
                ON DUPLICATE KEY UPDATE image=incoming.image, thumbnail=incoming.thumbnail
                """).param("id", lockAccount(username)).param("image", avatar.image())
                .param("thumbnail", avatar.thumbnail()).update();
    }

    @Transactional
    public void remove(String username) {
        db.sql("DELETE FROM user_avatars WHERE user_id=:id")
                .param("id", lockAccount(username)).update();
    }

    private long lockAccount(String username) {
        return db.sql("SELECT id FROM user_accounts WHERE username=:username AND active=1 FOR UPDATE")
                .param("username", username).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
