package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.Analysis;
import com.skilldevelopment.position.PositionModels.Gap;
import com.skilldevelopment.position.PositionModels.State;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;

/** Deterministic, read-only development guidance. No provider or persistence access. */
public final class CareerSkillInsights {
    private CareerSkillInsights() { }

    public record Insights(long positionId, String positionName, int totalRequired, int achieved,
                           int unconfirmed, int needsImprovement, int coveragePercent,
                           int totalGapLevels, List<Gap> priorities) { }

    public static Insights analyze(Analysis analysis) {
        if (analysis == null || analysis.position() == null || !analysis.position().active()
                || analysis.position().id() <= 0 || analysis.skills() == null
                || analysis.skills().isEmpty() || analysis.skills().size() > 200) {
            throw new IllegalArgumentException("Invalid active position framework");
        }
        var ids = new HashSet<Long>();
        int achieved = 0, unconfirmed = 0, needsImprovement = 0, totalGap = 0;
        for (Gap skill : analysis.skills()) {
            if (skill == null || skill.skillId() <= 0 || !ids.add(skill.skillId())
                    || skill.name() == null || skill.name().isBlank()
                    || skill.confirmedLevel() < 0 || skill.confirmedLevel() > 5
                    || skill.requiredLevel() < 1 || skill.requiredLevel() > 5) {
                throw new IllegalArgumentException("Invalid skill framework data");
            }
            int gap = Math.max(0, skill.requiredLevel() - skill.confirmedLevel());
            State status = gap == 0 ? State.ACHIEVED
                    : skill.confirmedLevel() == 0 ? State.MISSING : State.NEED_IMPROVEMENT;
            if (skill.gap() != gap || skill.status() != status) {
                throw new IllegalArgumentException("Inconsistent skill gap");
            }
            switch (status) {
                case ACHIEVED -> achieved++;
                case MISSING -> unconfirmed++;
                case NEED_IMPROVEMENT -> needsImprovement++;
            }
            totalGap += gap;
        }
        int count = analysis.skills().size();
        int coverage = (int) Math.round(100.0 * achieved / count);
        if (analysis.achieved() != achieved || analysis.outstanding() != count - achieved
                || analysis.coveragePercent() != coverage) {
            throw new IllegalArgumentException("Inconsistent position analysis");
        }
        List<Gap> priorities = analysis.skills().stream().filter(skill -> skill.gap() > 0)
                .sorted(Comparator.comparingInt(Gap::gap).reversed()
                        .thenComparing(Comparator.comparingInt(Gap::requiredLevel).reversed())
                        .thenComparingLong(Gap::skillId)).toList();
        return new Insights(analysis.position().id(), analysis.position().name(), count, achieved,
                unconfirmed, needsImprovement, coverage, totalGap, priorities);
    }
}
