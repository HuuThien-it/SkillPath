package com.skilldevelopment.approval;

import java.time.LocalDateTime;
import jakarta.validation.constraints.*;
import com.skilldevelopment.profile.SkillRequestStatus;
import com.skilldevelopment.profile.SkillUpdateRequest;

public final class ApprovalModels {
    private ApprovalModels() { }

    public record AssignManagerRequest(@NotNull Long managerId) { }

    public record AssignmentDto(Long employeeId, Long managerId, String managerName, LocalDateTime assignedAt) {
        public static AssignmentDto from(EmployeeManagerAssignment assignment) {
            return new AssignmentDto(assignment.getEmployeeId(), assignment.getManager().getId(),
                    assignment.getManager().getFullName(), assignment.getAssignedAt());
        }
    }

    public record ManagerReviewRequest(boolean approve, @Min(1) @Max(5) Integer evaluatedLevel,
                                       @Size(max=500) String comment) { }
    public record HrReviewRequest(boolean confirm, @Size(max=500) String comment) { }

    public record ApprovalDto(Long id, Long employeeId, String employeeName, String skillName,
                              String skillCode, int selfLevel, String experience, String evidenceUrl,
                              SkillRequestStatus status, LocalDateTime submittedAt,
                              Integer managerLevel, String managerComment) {
        public static ApprovalDto from(SkillUpdateRequest request, SkillRequestReview managerReview) {
            return new ApprovalDto(request.getId(), request.getEmployee().getId(),
                    request.getEmployee().getFullName(), request.getSkill().getName(),
                    request.getSkill().getCode(), request.getSelfLevel(), request.getExperience(),
                    request.getEvidenceUrl(), request.getStatus(), request.getSubmittedAt(),
                    managerReview == null ? null : managerReview.getEvaluatedLevel(),
                    managerReview == null ? null : managerReview.getComment());
        }
    }
}
