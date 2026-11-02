package com.skilldevelopment.skill;

public record SkillResponse(
        Long id,
        String code,
        String name,
        SkillCategory category,
        String description
) {
    public static SkillResponse from(Skill skill) {
        return new SkillResponse(skill.getId(), skill.getCode(), skill.getName(),
                skill.getCategory(), skill.getDescription());
    }
}
