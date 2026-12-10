package com.skilldevelopment.position;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public final class PositionModels {
    private PositionModels() { }

    public record Requirement(@NotNull @Positive Long skillId, @NotNull @Min(1) @Max(5) Integer level) { }
    public record Edit(@NotBlank @Size(max = 120) String name, @Size(max = 500) String description,
                       @NotNull Boolean active, @NotNull @Size(max = 200) List<@NotNull @Valid Requirement> skills) { }
    public record Position(long id, String name, String description, boolean active) { }
    public record RequiredSkill(long skillId, String name, int level) { }
    public record Framework(Position position, List<RequiredSkill> skills) { }
    public record Gap(long skillId, String name, int confirmedLevel, int requiredLevel, int gap, State status) {
        static Gap compare(RequiredSkill skill, int confirmed) {
            int difference = Math.max(0, skill.level() - confirmed);
            State state = difference == 0 ? State.ACHIEVED
                    : confirmed == 0 ? State.MISSING : State.NEED_IMPROVEMENT;
            return new Gap(skill.skillId(), skill.name(), confirmed, skill.level(), difference, state);
        }
    }
    public enum State { ACHIEVED, MISSING, NEED_IMPROVEMENT }
    public record Analysis(Position position, List<Gap> skills, long achieved, long outstanding, int coveragePercent) { }
}
