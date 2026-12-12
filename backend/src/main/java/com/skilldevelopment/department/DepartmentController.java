package com.skilldevelopment.department;

import com.skilldevelopment.admin.AdminActivityRecorder;

import com.skilldevelopment.auth.AdminAccounts;
import com.skilldevelopment.auth.AuthModels.AdminUserDto;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.auth.UserRole;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/departments")
@PreAuthorize("hasRole('ADMIN')")
public class DepartmentController {
    public record DepartmentDto(Long id, String code, String name, boolean active) {
        static DepartmentDto from(Department department) {
            return new DepartmentDto(department.id, department.code, department.name, department.active);
        }
    }

    public record CreateDepartment(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{2,30}") String code,
                                   @NotBlank @Size(min = 2, max = 120) String name) {
        public CreateDepartment {
            if (code != null) code = code.strip();
            if (name != null) name = name.strip();
        }
    }

    public record UpdateDepartment(@NotBlank @Size(min = 2, max = 120) String name, @NotNull Boolean active) {
        public UpdateDepartment {
            if (name != null) name = name.strip();
        }
    }

    public record MoveMember(@NotNull @Positive Long departmentId) { }
    public record MembershipChange(Long accountId, String accountName, Long actorId, String actorName,
                                   String previousDepartment, String newDepartment, LocalDateTime changedAt) { }
    public record DepartmentChange(String actorName, String previousName, String newName,
                                   Boolean previousActive, boolean newActive, LocalDateTime changedAt) { }
    public record DepartmentDetails(DepartmentDto department, List<AdminUserDto> members,
                                    List<DepartmentChange> changes, List<MembershipChange> membershipChanges) { }

    private final DepartmentRepository departments;
    private final UserAccountRepository accounts;
    private final AdminAccounts adminAccounts;
    private final JdbcTemplate jdbc;
    private final AdminActivityRecorder activity;
    private final com.skilldevelopment.notification.NotificationOutbox notifications;

    public DepartmentController(DepartmentRepository departments, UserAccountRepository accounts,
                                AdminAccounts adminAccounts, JdbcTemplate jdbc, AdminActivityRecorder activity,
                                com.skilldevelopment.notification.NotificationOutbox notifications) {
        this.departments = departments;
        this.accounts = accounts;
        this.adminAccounts = adminAccounts;
        this.jdbc = jdbc;
        this.activity = activity;
        this.notifications = notifications;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<DepartmentDto> list(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                                    @RequestParam(required = false) Boolean active) {
        return departments.search(q.strip().toLowerCase(Locale.ROOT), active)
                .stream().map(DepartmentDto::from).toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public DepartmentDetails details(@PathVariable long id) {
        Department department = departments.findById(id).orElseThrow(DepartmentController::notFound);
        var members = accounts.findByDepartmentIdOrderByIdAsc(id).stream().map(AdminUserDto::from).toList();
        var changes = jdbc.query("""
                SELECT a.full_name, h.previous_name, h.new_name, h.previous_active, h.new_active, h.changed_at
                FROM department_audit h JOIN user_accounts a ON a.id = h.actor_id
                WHERE h.department_id = ? ORDER BY h.id DESC
                """, (row, index) -> new DepartmentChange(row.getString("full_name"), row.getString("previous_name"),
                row.getString("new_name"), row.getObject("previous_active", Boolean.class),
                row.getBoolean("new_active"), row.getObject("changed_at", LocalDateTime.class)), id);
        var membershipChanges = jdbc.query("""
                SELECT h.account_id, u.full_name AS account_name, h.actor_id, a.full_name AS actor_name,
                       previous_department.code AS previous_department, new_department.code AS new_department,
                       h.changed_at
                FROM department_membership_audit h
                JOIN user_accounts u ON u.id = h.account_id
                JOIN user_accounts a ON a.id = h.actor_id
                LEFT JOIN departments previous_department ON previous_department.id = h.previous_department_id
                JOIN departments new_department ON new_department.id = h.new_department_id
                WHERE h.previous_department_id = ? OR h.new_department_id = ? ORDER BY h.id DESC
                """, (row, index) -> new MembershipChange(row.getLong("account_id"), row.getString("account_name"),
                row.getLong("actor_id"), row.getString("actor_name"), row.getString("previous_department"),
                row.getString("new_department"), row.getObject("changed_at", LocalDateTime.class)), id, id);
        return new DepartmentDetails(DepartmentDto.from(department), members, changes, membershipChanges);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DepartmentDto create(@Valid @RequestBody CreateDepartment change, @AuthenticationPrincipal Jwt jwt) {
        UserAccount actor = adminAccounts.lock(jwt).actor();
        Department department;
        try {
            department = departments.saveAndFlush(
                    new Department(change.code().toUpperCase(Locale.ROOT), change.name()));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã phòng ban đã tồn tại");
        }
        recordChange(department, actor, null, null);
        return DepartmentDto.from(department);
    }

    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public DepartmentDto update(@PathVariable long id, @Valid @RequestBody UpdateDepartment change,
                                 @AuthenticationPrincipal Jwt jwt) {
        UserAccount actor = adminAccounts.lock(jwt).actor();
        Department department = departments.lockById(id).orElseThrow(DepartmentController::notFound);
        if (department.active && !change.active() && accounts.existsByDepartmentId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chuyển toàn bộ thành viên trước khi ngừng phòng ban");
        }
        if (!department.name.equals(change.name()) || department.active != change.active()) {
            String previousName = department.name;
            boolean previousActive = department.active;
            department.name = change.name();
            department.active = change.active();
            recordChange(department, actor, previousName, previousActive);
        }
        return DepartmentDto.from(department);
    }

    @PutMapping("/members/{accountId}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AdminUserDto move(@PathVariable long accountId, @Valid @RequestBody MoveMember change,
                             @AuthenticationPrincipal Jwt jwt) {
        var locked = adminAccounts.lockForScopeChange(jwt, accountId);
        UserAccount member = locked.require(accountId);
        if (member.getDepartmentId() == null && member.getRole() != UserRole.EMPLOYEE
                && member.getRole() != UserRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ có thể chuyển Employee hoặc Manager");
        }
        Department department = departments.lockById(change.departmentId()).orElseThrow(DepartmentController::notFound);
        if (!department.active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phòng ban đích đã ngừng hoạt động");
        }
        Long previous = member.getDepartmentId();
        if (!Objects.equals(previous, department.id)) {
            var before = activity.currentScope(accountId);
            member.moveToDepartment(department.id);
            accounts.flush();
            activity.notifyRestoredScope(accountId, before);
            jdbc.update("""
                    INSERT INTO department_membership_audit
                        (actor_id, account_id, previous_department_id, new_department_id, changed_at)
                    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                    """, locked.actor().getId(), accountId, previous, department.id);
            notifications.accountEvent(com.skilldevelopment.notification.NotificationOutbox.Kind.ORG_DEPARTMENT_CHANGED,
                    accountId, java.util.UUID.randomUUID().toString());
        }
        return AdminUserDto.from(member);
    }

    private void recordChange(Department department, UserAccount actor, String previousName, Boolean previousActive) {
        jdbc.update("""
                INSERT INTO department_audit
                    (department_id, actor_id, previous_name, new_name, previous_active, new_active, changed_at)
                VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, department.id, actor.getId(), previousName, department.name, previousActive, department.active);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng ban");
    }
}
