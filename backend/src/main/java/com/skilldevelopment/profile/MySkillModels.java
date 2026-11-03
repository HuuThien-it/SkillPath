package com.skilldevelopment.profile;

import java.time.LocalDateTime;
import jakarta.validation.constraints.*;
import com.skilldevelopment.approval.SkillRequestReview;

public final class MySkillModels {
    private MySkillModels() { }

    public record CreateSkillRequest(
            @NotNull(message = "Vui lòng chọn kỹ năng") Long skillId,
            @NotNull(message = "Vui lòng chọn cấp độ") @Min(1) @Max(5) Integer selfLevel,
            @Size(max = 500, message = "Mô tả tối đa 500 ký tự") String experience,
            @Size(max = 500, message = "Đường dẫn minh chứng tối đa 500 ký tự") String evidenceUrl
    ) { }

    public record SkillRequestDto(Long id, Long skillId, String skillCode, String skillName,
                                  int selfLevel, String experience, String evidenceUrl,
                                  SkillRequestStatus status, LocalDateTime submittedAt,
                                  Integer managerLevel, String managerComment, String hrComment) {
        public static SkillRequestDto from(SkillUpdateRequest request, SkillRequestReview manager, SkillRequestReview hr) {
            return new SkillRequestDto(request.getId(), request.getSkill().getId(),
                    request.getSkill().getCode(), request.getSkill().getName(),
                    request.getSelfLevel(), request.getExperience(), request.getEvidenceUrl(),
                    request.getStatus(), request.getSubmittedAt(),
                    manager == null ? null : manager.getEvaluatedLevel(),
                    manager == null ? null : manager.getComment(),
                    hr == null ? null : hr.getComment());
        }
    }

    public record ConfirmedSkillDto(Long skillId, String skillCode, String skillName,
                                    int level, LocalDateTime confirmedAt) {
        public static ConfirmedSkillDto from(EmployeeSkill skill) {
            return new ConfirmedSkillDto(skill.getSkill().getId(), skill.getSkill().getCode(),
                    skill.getSkill().getName(), skill.getLevel(), skill.getConfirmedAt());
        }
    }
}
