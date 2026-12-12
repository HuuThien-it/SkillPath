package com.skilldevelopment.profile;

import com.skilldevelopment.people.PersonSearch;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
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
    @EntityGraph(attributePaths = {"employee", "skill"})
    @Query("""
            select r from SkillUpdateRequest r join r.employee e
            where (:status is null or r.status = :status)
              and (:requestId is null or r.id = :requestId)
              and (:departmentId is null or coalesce(r.employee.departmentId, 0) = :departmentId)
              and (:skillId is null or r.skill.id = :skillId)
              and
            """ + PersonSearch.HQL_PREDICATE)
    Page<SkillUpdateRequest> findForHr(SkillRequestStatus status, Long departmentId, Long skillId,
                                      String person, Long requestId, Pageable page);

    @Query("""
            select s from Skill s where exists (select 1 from SkillUpdateRequest r where r.skill = s)
            order by s.name, s.id
            """)
    List<Skill> findProposedSkills();

    @EntityGraph(attributePaths = {"employee", "skill"})
    @Query("""
            select r from SkillUpdateRequest r join r.employee e
            where r.employee.id in :employeeIds
              and (:requestId is null or r.id = :requestId)
              and (:status is null or r.status = :status)
              and (:skillId is null or r.skill.id = :skillId)
              and
            """ + PersonSearch.HQL_PREDICATE)
    Page<SkillUpdateRequest> findForManager(List<Long> employeeIds, SkillRequestStatus status, Long skillId,
                                           String person, Long requestId, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select request from SkillUpdateRequest request where request.id = :id")
    Optional<SkillUpdateRequest> lockById(@Param("id") Long id);
}
