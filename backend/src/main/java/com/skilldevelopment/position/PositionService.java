package com.skilldevelopment.position;

import com.skilldevelopment.position.PositionModels.*;
import com.skilldevelopment.notification.NotificationOutbox;
import java.sql.Statement;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PositionService {
    public static final int RECOMMENDATION_THRESHOLD_PERCENT = 70;
    private static final RowMapper<Position> POSITION = (row, index) -> new Position(
            row.getLong("id"), row.getString("name"), row.getString("description"), row.getBoolean("active"));
    private final JdbcTemplate jdbc;

    private final NotificationOutbox notifications;

    public PositionService(JdbcTemplate jdbc, NotificationOutbox notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Position> list(boolean activeOnly) {
        return jdbc.query("SELECT id, name, description, active FROM job_positions"
                + (activeOnly ? " WHERE active = TRUE" : "") + " ORDER BY name, id", POSITION);
    }

    @Transactional(readOnly = true)
    public Framework framework(long id) {
        return new Framework(position(id, false), jdbc.query("""
                SELECT s.id, s.name, r.required_level
                FROM position_skill_requirements r JOIN skills s ON s.id = r.skill_id
                WHERE r.position_id = ? ORDER BY s.name, s.id
                """, (row, index) -> new RequiredSkill(row.getLong(1), row.getString(2), row.getInt(3)), id));
    }

    @Transactional
    public Framework save(Long id, Edit edit) {
        var seen = new HashSet<Long>();
        for (Requirement requirement : edit.skills()) {
            if (!seen.add(requirement.skillId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỹ năng bị trùng trong khung năng lực");
            }
            if (jdbc.queryForObject("SELECT COUNT(*) FROM skills WHERE id = ?", Integer.class,
                    requirement.skillId()) != 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỹ năng không tồn tại");
            }
        }
        long positionId;
        try {
            if (id == null) {
                var key = new GeneratedKeyHolder();
                jdbc.update(connection -> {
                    var statement = connection.prepareStatement(
                            "INSERT INTO job_positions(name, description, active) VALUES (?, ?, ?)",
                            Statement.RETURN_GENERATED_KEYS);
                    statement.setString(1, edit.name().strip());
                    statement.setString(2, edit.description());
                    statement.setBoolean(3, edit.active());
                    return statement;
                }, key);
                positionId = java.util.Objects.requireNonNull(key.getKey()).longValue();
            } else {
                position(id, true);
                positionId = id;
                jdbc.update("UPDATE job_positions SET name = ?, description = ?, active = ? WHERE id = ?",
                        edit.name().strip(), edit.description(), edit.active(), positionId);
                jdbc.update("DELETE FROM position_skill_requirements WHERE position_id = ?", positionId);
            }
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên vị trí đã tồn tại", exception);
        }
        for (Requirement requirement : edit.skills()) {
            jdbc.update("INSERT INTO position_skill_requirements VALUES (?, ?, ?)",
                    positionId, requirement.skillId(), requirement.level());
        }
        if (edit.active() && !edit.skills().isEmpty()) notifications.queuePositionMatches(positionId, null);
        return framework(positionId);
    }

    @Transactional(readOnly = true)
    public Analysis analyze(long id, String username) {
        Position target = position(id, false);
        if (!target.active()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vị trí không còn hoạt động");
        }
        Long employeeId = jdbc.queryForObject("SELECT id FROM user_accounts WHERE username = ?", Long.class, username);
        return analyze(target, employeeId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.CONFLICT, "Vị trí chưa có khung năng lực"));
    }

    @Transactional(readOnly = true)
    public Optional<Analysis> analyzeForHr(long positionId, long employeeId) {
        return analyze(position(positionId, false), employeeId);
    }

    @Transactional(readOnly = true)
    public List<Analysis> recommendations(String username) {
        Long employeeId = jdbc.queryForObject("SELECT id FROM user_accounts WHERE username = ?", Long.class, username);
        return list(true).stream()
                .flatMap(target -> analyze(target, employeeId).stream())
                .filter(PositionService::meetsRecommendationThreshold)
                .sorted(Comparator.comparingDouble((Analysis match) ->
                        (double) match.achieved() / match.skills().size()).reversed()
                        .thenComparing(match -> match.position().name(), String.CASE_INSENSITIVE_ORDER)
                        .thenComparingLong(match -> match.position().id()))
                .toList();
    }

    static boolean meetsRecommendationThreshold(Analysis match) {
        return !match.skills().isEmpty() && 100L * match.achieved() >= (long) RECOMMENDATION_THRESHOLD_PERCENT * match.skills().size();
    }

    private Optional<Analysis> analyze(Position target, long employeeId) {
        List<Gap> gaps = jdbc.query("""
                SELECT s.id, s.name, r.required_level, COALESCE(es.level, 0)
                FROM position_skill_requirements r JOIN skills s ON s.id = r.skill_id
                LEFT JOIN employee_skills es ON es.skill_id = s.id
                    AND es.employee_id = ?
                WHERE r.position_id = ? ORDER BY s.name, s.id
                """, (row, index) -> Gap.compare(new RequiredSkill(row.getLong(1), row.getString(2),
                        row.getInt(3)), row.getInt(4)), employeeId, target.id());
        if (gaps.isEmpty()) return Optional.empty();
        long achieved = gaps.stream().filter(gap -> gap.status() == State.ACHIEVED).count();
        return Optional.of(new Analysis(target, gaps, achieved, gaps.size() - achieved,
                (int) Math.round(100.0 * achieved / gaps.size())));
    }

    private Position position(long id, boolean lock) {
        return jdbc.query("SELECT id, name, description, active FROM job_positions WHERE id = ?"
                + (lock ? " FOR UPDATE" : ""), POSITION, id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy vị trí"));
    }
}
