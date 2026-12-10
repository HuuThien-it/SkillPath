package com.skilldevelopment.dashboard;

import com.skilldevelopment.dashboard.DepartmentCompetencyService.DepartmentStats;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/dashboard")
@PreAuthorize("hasRole('ADMIN')")
public class AdminDashboardController {
    public record Accounts(long total, long active, long locked, long admin, long hr, long manager, long employee) { }
    public record Overview(Accounts accounts, long departments, long activeDepartments, long unassignedEmployees,
                           List<DepartmentStats> departmentCompetencies) { }

    private final JdbcClient db;
    private final DepartmentCompetencyService competencies;

    public AdminDashboardController(JdbcClient db, DepartmentCompetencyService competencies) {
        this.db = db;
        this.competencies = competencies;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Overview overview() {
        Accounts accounts = db.sql("""
                SELECT COUNT(*) AS total, SUM(active = 1) AS active, SUM(active = 0) AS locked_count,
                       SUM(role = 'ADMIN') AS admins, SUM(role = 'HR') AS hr,
                       SUM(role = 'MANAGER') AS managers, SUM(role = 'EMPLOYEE') AS employees
                FROM user_accounts
                """).query((row, index) -> new Accounts(row.getLong("total"), row.getLong("active"),
                        row.getLong("locked_count"), row.getLong("admins"), row.getLong("hr"), row.getLong("managers"),
                        row.getLong("employees"))).single();
        List<DepartmentStats> rows = competencies.summarizeAll();
        long departmentCount = rows.stream().filter(row -> row.departmentId() != null).count();
        long activeCount = rows.stream().filter(row -> Boolean.TRUE.equals(row.active())).count();
        long unassigned = rows.stream().filter(row -> row.departmentId() == null)
                .mapToLong(DepartmentStats::employees).sum();
        return new Overview(accounts, departmentCount, activeCount, unassigned, rows);
    }
}
