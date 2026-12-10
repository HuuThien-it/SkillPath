package com.skilldevelopment.approval;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeManagerAssignmentRepository extends JpaRepository<EmployeeManagerAssignment, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select assignment from EmployeeManagerAssignment assignment where assignment.employeeId = :employeeId")
    Optional<EmployeeManagerAssignment> findLockedByEmployeeId(@Param("employeeId") Long employeeId);
    List<EmployeeManagerAssignment> findAllByOrderByEmployeeIdAsc();
    List<EmployeeManagerAssignment> findByManager_Id(Long managerId);
}
