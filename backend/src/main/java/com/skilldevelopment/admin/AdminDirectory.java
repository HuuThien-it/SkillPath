package com.skilldevelopment.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users/picker")
@PreAuthorize("hasRole('ADMIN')")
public class AdminDirectory {
    public static final String COLUMNS = "e.id,e.full_name,e.username,e.department_id,d.name AS department_name";
    public static final String SOURCE = " FROM user_accounts e LEFT JOIN departments d ON d.id=e.department_id ";
    public record Person(long id, String fullName, String username, Long departmentId, String departmentName) {}
    record Page(List<Person> items, boolean more) {}

    private final JdbcClient db;

    AdminDirectory(JdbcClient db) { this.db = db; }

    @GetMapping
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Page search(@RequestParam(defaultValue="") @Size(max=120) String q,
                       @RequestParam(defaultValue="0") @Min(0) @Max(1000000) int page,
                       @RequestParam(required=false) @Positive Long targetDepartment) {
        String where = """
                WHERE ((:dept IS NULL AND e.active AND e.role='EMPLOYEE')
                    OR (:dept IS NOT NULL AND NOT (e.department_id <=> :dept)
                        AND (e.role IN ('EMPLOYEE','MANAGER') OR e.department_id IS NOT NULL)))
                    AND
                """ + com.skilldevelopment.people.PersonSearch.PREDICATE;
        int size = 20;
        var rows = db.sql("SELECT " + COLUMNS + SOURCE + where + " ORDER BY e.full_name,e.id LIMIT :size OFFSET :offset")
                .param("dept", targetDepartment).param("person", com.skilldevelopment.people.PersonSearch.pattern(q)).param("size", size + 1)
                .param("offset", (long) page * size).query(Person.class).list();
        return new Page(rows.stream().limit(size).toList(), rows.size() > size);
    }

}
