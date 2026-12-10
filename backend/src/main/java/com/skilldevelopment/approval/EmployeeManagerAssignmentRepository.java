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
    @Query(value = "SELECT employee_id FROM manager_employee_scope WHERE manager_id = :managerId", nativeQuery = true)
    List<Long> findScopedEmployeeIds(@Param("managerId") long managerId);

    @Query(value = """
            SELECT COUNT(*) FROM manager_employee_scope WHERE manager_id = :managerId AND employee_id = :employeeId
            """, nativeQuery = true)
    long countInScope(@Param("managerId") long managerId, @Param("employeeId") long employeeId);
}
