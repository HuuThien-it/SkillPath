package com.skilldevelopment.admin;

import com.skilldevelopment.people.PersonSearch;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/audit")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {
    public enum TargetType { ACCOUNT, DEPARTMENT }

    public enum Action {
        ACCOUNT_CREATED, ACCOUNT_UPDATED, ACCOUNT_LOCKED, ACCOUNT_UNLOCKED, ROLE_CHANGED,
        DEPARTMENT_CREATED, DEPARTMENT_UPDATED, DEPARTMENT_MOVED, MANAGER_ASSIGNED, MANAGER_CHANGED, SESSIONS_REVOKED
    }

    public record Entry(String id, Action action, long actorId, String actor, TargetType targetType,
                        long targetId, String target, String before, String after, LocalDateTime changedAt) { }

    public record AuditPage(List<Entry> items, int page, int size, long totalElements, long totalPages) { }

    private static final String FILTERED_EVENTS = """
            FROM admin_activity_log e
            JOIN user_accounts actor ON actor.id = e.actor_id
            LEFT JOIN user_accounts account ON e.target_type = 'ACCOUNT' AND account.id = e.target_id
            LEFT JOIN departments department ON e.target_type = 'DEPARTMENT' AND department.id = e.target_id
            WHERE (:action = '' OR e.action = :action) AND (:targetType = '' OR e.target_type = :targetType)
              AND e.changed_at >= :first AND e.changed_at <= :last
              AND (""" + PersonSearch.forAlias("actor") + " OR " + PersonSearch.forAlias("account") + """
                   OR LOCATE(:q, LOWER(department.code)) > 0 OR LOCATE(:q, LOWER(department.name)) > 0
                   OR e.target_id = :targetId)
            """;

    private final JdbcClient db;

    public AdminAuditController(JdbcClient db) {
        this.db = db;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public AuditPage list(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                         @RequestParam(required = false) Action action,
                         @RequestParam(required = false) TargetType targetType,
                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                         @RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
                         @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        var first = from == null ? LocalDate.of(1000, 1, 1) : from;
        var last = to == null ? LocalDate.of(9999, 12, 31) : to;
        if (first.isAfter(last) || first.getYear() < 1000 || last.getYear() > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khoảng ngày không hợp lệ");
        }

        String term = q.strip().toLowerCase(Locale.ROOT);
        long targetId;
        try {
            targetId = Long.parseLong(term);
        } catch (NumberFormatException exception) {
            targetId = -1;
        }
        var params = Map.of("action", action == null ? "" : action.name(),
                "targetType", targetType == null ? "" : targetType.name(), "q", term, "targetId", targetId,
                "first", first.atStartOfDay(), "last", last.atTime(23, 59, 59, 999_999_000));

        long total = db.sql("SELECT COUNT(*) " + FILTERED_EVENTS).params(params).param("person", PersonSearch.pattern(q)).query(Long.class).single();
        var rows = db.sql("""
                SELECT e.*, actor.username AS actor_name, COALESCE(account.username, department.code) AS target_name
                """ + FILTERED_EVENTS + """
                ORDER BY e.changed_at DESC, e.source DESC, e.event_id DESC LIMIT :size OFFSET :offset
                """).params(params).param("person", PersonSearch.pattern(q)).param("size", size).param("offset", (long) page * size)
                .query((row, index) -> new Entry(row.getString("source") + ":" + row.getLong("event_id"),
                        Action.valueOf(row.getString("action")), row.getLong("actor_id"), row.getString("actor_name"),
                        TargetType.valueOf(row.getString("target_type")), row.getLong("target_id"),
                        row.getString("target_name"), row.getString("previous_value"), row.getString("new_value"),
                        row.getObject("changed_at", LocalDateTime.class))).list();
        return new AuditPage(rows, page, size, total, Math.ceilDiv(total, size));
    }
}
