package com.skilldevelopment.approval;

import java.time.LocalDateTime;
import jakarta.validation.Valid;
import java.util.List;
import jakarta.validation.constraints.*;
import com.skilldevelopment.profile.SkillRequestStatus;
import com.skilldevelopment.profile.SkillUpdateRequest;

public final class ApprovalModels {
    private ApprovalModels() { }

    public record AssignmentSnapshot(Long departmentId, LocalDateTime assignedAt) { }

    public record AssignManagerRequest(@NotNull @Positive Long managerId, @Valid AssignmentSnapshot snapshot) { }

    public record AssignmentDto(Long employeeId, Long managerId, String managerName, LocalDateTime assignedAt) {
        public static AssignmentDto from(EmployeeManagerAssignment assignment) {
            return new AssignmentDto(assignment.getEmployeeId(), assignment.getManager().getId(),
                    assignment.getManager().getFullName(), assignment.getAssignedAt());
        }
    }

    public record ManagerReviewRequest(boolean approve, @Min(1) @Max(5) Integer evaluatedLevel,
                                       @Size(max=500) String comment) { }
    public record HrReviewRequest(boolean confirm, @Size(max=500) String comment) { }

    public record EvidenceReturnRequest(@NotBlank @Size(max=500) String comment) { }

    public record SkillOption(long id, String name) { }
    public record HrPage(List<HrQueueItem> items, long total) { }
    public record HrQueueItem(ApprovalDto proposal, Long departmentId, List<ReviewEntry> history) { }
    public record ReviewEntry(Long id, ReviewStage stage, ReviewDecision decision, String reviewer,
                              Integer evaluatedLevel, String comment, LocalDateTime reviewedAt) {
        public static ReviewEntry from(SkillRequestReview review) {
            return new ReviewEntry(review.getId(), review.getStage(), review.getDecision(), review.getReviewerName(),
                    review.getEvaluatedLevel(), review.getComment(), review.getReviewedAt());
        }
    }

    public record ApprovalDto(Long id, Long employeeId, String employeeName, String skillName,
                              String skillCode, int selfLevel, String experience, String evidenceUrl,
                              SkillRequestStatus status, LocalDateTime submittedAt,
                              Integer managerLevel, String managerComment, Long trainingEnrollmentId) {
        public static ApprovalDto from(SkillUpdateRequest request, SkillRequestReview managerReview) {
            return new ApprovalDto(request.getId(), request.getEmployee().getId(),
                    request.getEmployee().getFullName(), request.getSkill().getName(),
                    request.getSkill().getCode(), request.getSelfLevel(), request.getExperience(),
                    request.getEvidenceUrl(), request.getStatus(), request.getSubmittedAt(),
                    managerReview == null ? null : managerReview.getEvaluatedLevel(),
                    managerReview == null ? null : managerReview.getComment(), request.getTrainingEnrollmentId());
        }
    }
}
