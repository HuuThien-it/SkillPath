package com.skilldevelopment.profile;

import java.util.List;
import java.util.Optional;
import com.skilldevelopment.skill.Skill;
import org.springframework.data.jpa.repository.JpaRepository;
import com.skilldevelopment.auth.UserAccount;

public interface EmployeeSkillRepository extends JpaRepository<EmployeeSkill, Long> {
    List<EmployeeSkill> findByEmployeeOrderBySkill_NameAsc(UserAccount employee);
    Optional<EmployeeSkill> findByEmployeeAndSkill(UserAccount employee, Skill skill);
}
