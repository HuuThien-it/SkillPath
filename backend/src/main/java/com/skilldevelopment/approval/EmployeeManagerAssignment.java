package com.skilldevelopment.approval;

import java.time.LocalDateTime;
import com.skilldevelopment.auth.UserAccount;
import jakarta.persistence.*;

@Entity
@Table(name = "employee_manager_assignments")
public class EmployeeManagerAssignment {
    @Id
    @Column(name = "employee_id", nullable = false)
    private Long employeeId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "manager_id", nullable = false)
    private UserAccount manager;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assigned_by", nullable = false)
    private UserAccount assignedBy;

    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt;

    protected EmployeeManagerAssignment() { }

    public EmployeeManagerAssignment(UserAccount employee, UserAccount manager, UserAccount admin) {
        this.employeeId = employee.getId();
        update(manager, admin);
    }

    public void update(UserAccount manager, UserAccount admin) {
        this.manager = manager;
        this.assignedBy = admin;
        this.assignedAt = LocalDateTime.now(java.time.Clock.systemUTC());
    }

    public Long getEmployeeId() { return employeeId; }
    public UserAccount getManager() { return manager; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
}
