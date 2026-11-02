package com.skilldevelopment.skill;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SkillRepository extends JpaRepository<Skill, Long> {
    List<Skill> findByActiveTrueOrderByNameAsc();
    Optional<Skill> findByCodeIgnoreCase(String code);
}
