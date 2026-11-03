package com.skilldevelopment.profile;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.skill.Skill;

public interface SkillUpdateRequestRepository extends JpaRepository<SkillUpdateRequest, Long> {
    List<SkillUpdateRequest> findByEmployeeOrderBySubmittedAtDesc(UserAccount employee);
    boolean existsByEmployeeAndSkillAndStatus(UserAccount employee, Skill skill, SkillRequestStatus status);
    boolean existsByEmployeeAndSkillAndStatusIn(UserAccount employee, Skill skill, List<SkillRequestStatus> statuses);
    List<SkillUpdateRequest> findByStatusOrderBySubmittedAtAsc(SkillRequestStatus status);
    List<SkillUpdateRequest> findByStatusAndEmployee_IdInOrderBySubmittedAtAsc(SkillRequestStatus status, List<Long> employeeIds);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select request from SkillUpdateRequest request where request.id = :id")
    Optional<SkillUpdateRequest> lockById(@Param("id") Long id);
}
