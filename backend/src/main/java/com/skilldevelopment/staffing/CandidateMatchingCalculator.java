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
    // V3.3 may introduce a separately versioned ranking policy.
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

    static BigDecimal percentage(long numerator, long denominator) {
        return denominator == 0 ? null : BigDecimal.valueOf(numerator).movePointRight(2)
                .divide(BigDecimal.valueOf(denominator), 2, RoundingMode.HALF_UP);
    }
}
