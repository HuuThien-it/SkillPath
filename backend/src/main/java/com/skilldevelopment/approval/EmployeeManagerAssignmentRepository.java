package com.skilldevelopment.approval;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeManagerAssignmentRepository extends JpaRepository<EmployeeManagerAssignment, Long> {
    boolean existsByEmployeeIdAndManager_Id(Long employeeId, Long managerId);
    List<EmployeeManagerAssignment> findAllByOrderByEmployeeIdAsc();
    List<EmployeeManagerAssignment> findByManager_Id(Long managerId);
}
