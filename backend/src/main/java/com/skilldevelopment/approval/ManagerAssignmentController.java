package com.skilldevelopment.approval;

import com.skilldevelopment.admin.AdminActivityRecorder;
import com.skilldevelopment.admin.AdminDirectory;
import org.springframework.jdbc.core.simple.JdbcClient;
import java.util.List;
import java.util.Objects;
import com.skilldevelopment.auth.*;
import com.skilldevelopment.approval.ApprovalModels.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/manager-assignments")
@PreAuthorize("hasRole('ADMIN')")
public class ManagerAssignmentController {
    private final EmployeeManagerAssignmentRepository assignments;
    private final AdminAccounts adminAccounts;

    private final AdminActivityRecorder activity;
    private final JdbcClient db;

    public record Details(AdminDirectory.Person employee, AssignmentDto assignment, boolean assignmentActive,
                          List<AdminDirectory.Person> managers) { }

    public ManagerAssignmentController(EmployeeManagerAssignmentRepository assignments, AdminAccounts adminAccounts,
                                       AdminActivityRecorder activity, JdbcClient db) {
        this.assignments = assignments;
        this.adminAccounts = adminAccounts;
        this.activity = activity;
        this.db = db;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AssignmentDto> list() {
        return assignments.findAllByOrderByEmployeeIdAsc().stream().map(AssignmentDto::from).toList();
    }

    @GetMapping("/{employeeId}")
    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Details details(@PathVariable @jakarta.validation.constraints.Positive long employeeId) {
        var employee = db.sql("SELECT " + AdminDirectory.COLUMNS + AdminDirectory.SOURCE
                + " WHERE e.id=:id AND e.role='EMPLOYEE' AND e.active")
                .param("id", employeeId).query(AdminDirectory.Person.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân viên đang hoạt động"));
        var assignment = assignments.findById(employeeId).map(AssignmentDto::from).orElse(null);
        var managers = db.sql("SELECT " + AdminDirectory.COLUMNS + AdminDirectory.SOURCE + """
                WHERE e.role='MANAGER' AND e.active
                    AND (e.department_id <=> :departmentId) AND (d.active OR e.department_id IS NULL)
                ORDER BY e.full_name,e.id
                """).param("departmentId", employee.departmentId()).query(AdminDirectory.Person.class).list();
        return new Details(employee, assignment, assignment != null &&
                managers.stream().anyMatch(manager -> manager.id() == assignment.managerId()), managers);
    }

    @PutMapping("/{employeeId}")
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public AssignmentDto assign(@PathVariable Long employeeId, @Valid @RequestBody AssignManagerRequest request,
                                @AuthenticationPrincipal Jwt jwt) {
        var locked = adminAccounts.lock(jwt, employeeId, request.managerId());
        UserAccount admin = locked.actor();
        UserAccount employee = locked.find(employeeId)
                .filter(UserAccount::isActive)
                .filter(u -> u.getRole() == UserRole.EMPLOYEE)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản Employee không hợp lệ"));
        UserAccount manager = locked.find(request.managerId())
                .filter(UserAccount::isActive)
                .filter(u -> u.getRole() == UserRole.MANAGER)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản Manager không hợp lệ"));
        if (!Objects.equals(employee.getDepartmentId(), manager.getDepartmentId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Manager và Employee phải cùng phòng ban hoặc cùng chưa được xếp phòng");
        }
        var existing = assignments.findLockedByEmployeeId(employee.getId());
        Long previous = existing.map(assignment -> assignment.getManager().getId()).orElse(null);
        if (manager.getId().equals(previous)) return AssignmentDto.from(existing.orElseThrow());
        if (request.snapshot() != null && (!Objects.equals(request.snapshot().departmentId(), employee.getDepartmentId())
                || !Objects.equals(request.snapshot().assignedAt(), existing.map(EmployeeManagerAssignment::getAssignedAt).orElse(null)))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phòng ban hoặc phân công đã thay đổi. Hãy tải lại hồ sơ.");
        }

        EmployeeManagerAssignment assignment = existing.orElseGet(() -> new EmployeeManagerAssignment(employee, manager, admin));
        if (existing.isPresent()) assignment.update(manager, admin);
        AssignmentDto result = AssignmentDto.from(assignments.saveAndFlush(assignment));
        activity.assignment(admin, employee.getId(), previous, manager.getId());
        return result;
    }
}
