package com.skilldevelopment.approval;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SkillRequestReviewRepository extends JpaRepository<SkillRequestReview, Long> {
    Optional<SkillRequestReview> findByRequest_IdAndStage(Long requestId, ReviewStage stage);
    List<SkillRequestReview> findByRequest_IdIn(List<Long> requestIds);
    List<SkillRequestReview> findByRequest_IdInAndStage(List<Long> requestIds, ReviewStage stage);
}
