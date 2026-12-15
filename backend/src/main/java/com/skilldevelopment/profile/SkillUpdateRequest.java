package com.skilldevelopment.profile;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.skill.Skill;

@Entity
@Table(name = "skill_update_requests")
public class SkillUpdateRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private UserAccount employee;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Column(name = "self_level", nullable = false)
    private int selfLevel;

    @Column(length = 500)
    private String experience;

    @Column(name = "evidence_url", length = 500)
    private String evidenceUrl;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 30)
    private SkillRequestStatus status;

    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt;

    @Column(name = "evidence_count_at_return", nullable = false)
    private long evidenceCountAtReturn;

    @Column(name = "training_enrollment_id")
    private Long trainingEnrollmentId;
    public Long getTrainingEnrollmentId() { return trainingEnrollmentId; }

    public long getEvidenceCountAtReturn() { return evidenceCountAtReturn; }
    public void returnForEvidence(SkillRequestStatus status, long evidenceCount) {
        this.status = status;
        this.evidenceCountAtReturn = evidenceCount;
    }

    protected SkillUpdateRequest() { }

    public SkillUpdateRequest(UserAccount employee, Skill skill, int selfLevel,
                              String experience, String evidenceUrl) {
        this.employee = employee;
        this.skill = skill;
        this.selfLevel = selfLevel;
        this.experience = experience;
        this.evidenceUrl = evidenceUrl;
        this.status = SkillRequestStatus.PENDING_MANAGER;
        this.submittedAt = LocalDateTime.now(java.time.Clock.systemUTC());
    }

    public void setStatus(SkillRequestStatus status) { this.status = status; }
    public UserAccount getEmployee() { return employee; }
    public Long getId() { return id; }
    public Skill getSkill() { return skill; }
    public int getSelfLevel() { return selfLevel; }
    public String getExperience() { return experience; }
    public String getEvidenceUrl() { return evidenceUrl; }
    public SkillRequestStatus getStatus() { return status; }
    public LocalDateTime getSubmittedAt() { return submittedAt; }
}
