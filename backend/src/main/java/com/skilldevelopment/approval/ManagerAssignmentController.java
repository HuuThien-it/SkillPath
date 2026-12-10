package com.skilldevelopment.approval;

import com.skilldevelopment.admin.AdminActivityRecorder;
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

    public ManagerAssignmentController(EmployeeManagerAssignmentRepository assignments, AdminAccounts adminAccounts,
                                       AdminActivityRecorder activity) {
        this.assignments = assignments;
        this.adminAccounts = adminAccounts;
        this.activity = activity;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AssignmentDto> list() {
        return assignments.findAllByOrderByEmployeeIdAsc().stream().map(AssignmentDto::from).toList();
    }

    @PutMapping("/{employeeId}")
    @Transactional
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

        EmployeeManagerAssignment assignment = existing.orElseGet(() -> new EmployeeManagerAssignment(employee, manager, admin));
        if (existing.isPresent()) assignment.update(manager, admin);
        AssignmentDto result = AssignmentDto.from(assignments.saveAndFlush(assignment));
        activity.assignment(admin, employee.getId(), previous, manager.getId());
        return result;
    }
}
