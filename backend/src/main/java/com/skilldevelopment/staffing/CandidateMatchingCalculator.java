package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
class CandidateMatchingCalculator {
    static final String ALGORITHM = "weighted-v1";
    Match calculate(List<Requirement> requirements, Map<Long, Integer> official) {
        if (requirements == null || requirements.isEmpty()) return new Match(0, 0, 0, 0, null, List.of());
        int met = 0;
        int gap = 0;
        List<SkillMatch> details = new ArrayList<>(requirements.size());
        for (var requirement : requirements) {
            Integer level = official.get(requirement.skillId());
            boolean meetsMinimum = level != null && level >= requirement.minimumLevel();
            if (meetsMinimum) met++;
            gap += Math.max(0, requirement.minimumLevel() - (level == null ? 0 : level));
            details.add(new SkillMatch(requirement.skillId(), requirement.name(), requirement.minimumLevel(),
                    level, meetsMinimum));
        }
        return new Match(met, requirements.size(), requirements.size() - met, gap,
                percentage(met, requirements.size()), List.copyOf(details));
    }

    DetailedMatch explain(List<Requirement> requirements, Map<Long, Integer> official, long version,
                          int related, Capacity capacity, Eligibility eligibility) {
        int totalWeight = 0;
        int metWeight = 0;
        int attainmentUnits = 0;
        var skills = new ArrayList<SkillDeficit>(requirements.size());
        for (var requirement : requirements) {
            Integer level = official.get(requirement.skillId());
            int required = requirement.minimumLevel();
            int actual = level == null ? 0 : level;
            int deficit = Math.max(0, required - actual);
            totalWeight += requirement.weight();
            if (deficit == 0) metWeight += requirement.weight();
            // 60 is divisible by every supported minimum level (1–5).
            attainmentUnits += requirement.weight() * Math.min(actual, required) * (60 / required);
            skills.add(new SkillDeficit(requirement.skillId(), requirement.name(), required, requirement.weight(),
                    requirement.type(), level, deficit == 0, deficit));
        }
        return new DetailedMatch(ALGORITHM, version, percentage(metWeight, totalWeight),
                percentage(attainmentUnits, 60L * totalWeight), List.copyOf(skills),
                skills.stream().filter(skill -> skill.type() == RequirementType.MANDATORY && !skill.met()).toList(),
                related, capacity, eligibility);
    }

    static BigDecimal percentage(long numerator, long denominator) {
        return denominator == 0 ? null : BigDecimal.valueOf(numerator).movePointRight(2)
                .divide(BigDecimal.valueOf(denominator), 2, RoundingMode.HALF_UP);
    }
}
