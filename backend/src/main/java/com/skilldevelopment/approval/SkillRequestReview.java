package com.skilldevelopment.approval;

import java.time.LocalDateTime;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.profile.SkillUpdateRequest;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "skill_request_reviews")
public class SkillRequestReview {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "request_id", nullable = false)
    private SkillUpdateRequest request;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reviewer_id", nullable = false)
    private UserAccount reviewer;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private ReviewStage stage;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private ReviewDecision decision;

    @Column(name = "evaluated_level")
    private Integer evaluatedLevel;

    @Column(name = "review_comment", length = 500)
    private String comment;

    @Column(name = "reviewed_at", nullable = false)
    private LocalDateTime reviewedAt;

    protected SkillRequestReview() { }

    public SkillRequestReview(SkillUpdateRequest request, UserAccount reviewer, ReviewStage stage,
                              ReviewDecision decision, Integer evaluatedLevel, String comment) {
        this.request = request;
        this.reviewer = reviewer;
        this.stage = stage;
        this.decision = decision;
        this.evaluatedLevel = evaluatedLevel;
        this.comment = comment;
        this.reviewedAt = LocalDateTime.now(java.time.Clock.systemUTC());
    }

    public Long getId() { return id; }
    public SkillUpdateRequest getRequest() { return request; }
    String getReviewerName() { return reviewer.getFullName(); }
    public ReviewStage getStage() { return stage; }
    public ReviewDecision getDecision() { return decision; }
    public Integer getEvaluatedLevel() { return evaluatedLevel; }
    public String getComment() { return comment; }
    public LocalDateTime getReviewedAt() { return reviewedAt; }
}
