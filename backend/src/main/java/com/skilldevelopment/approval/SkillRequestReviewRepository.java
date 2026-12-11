package com.skilldevelopment.approval;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SkillRequestReviewRepository extends JpaRepository<SkillRequestReview, Long> {
    Optional<SkillRequestReview> findFirstByRequest_IdAndStageAndDecisionOrderByIdDesc(Long requestId, ReviewStage stage, ReviewDecision decision);
    List<SkillRequestReview> findByRequest_IdIn(List<Long> requestIds);
    List<SkillRequestReview> findByRequest_IdInAndStageAndDecision(List<Long> requestIds, ReviewStage stage, ReviewDecision decision);
}
