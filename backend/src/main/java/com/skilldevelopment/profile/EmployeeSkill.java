package com.skilldevelopment.profile;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.skill.Skill;

@Entity
@Table(name = "employee_skills")
public class EmployeeSkill {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private UserAccount employee;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;
    @Column(nullable = false)
    private int level;
    @Column(name = "confirmed_at", nullable = false)
    private LocalDateTime confirmedAt;

    protected EmployeeSkill() { }
    public EmployeeSkill(UserAccount employee, Skill skill, int level) {
        this.employee = employee;
        this.skill = skill;
        confirm(level);
    }
    public void confirm(int level) {
        this.level = level;
        this.confirmedAt = LocalDateTime.now(java.time.Clock.systemUTC());
    }
    public Skill getSkill() { return skill; }
    public int getLevel() { return level; }
    public LocalDateTime getConfirmedAt() { return confirmedAt; }
}
