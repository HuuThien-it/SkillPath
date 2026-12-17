package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.Analysis;

/** Development-only indicators, not a hiring score or personnel decision. */
public final class CareerReadiness {
    private CareerReadiness() { }

    public enum Status { ALL_REQUIREMENTS_MET, DEVELOPMENT_NEEDED, NO_CONFIRMED_SKILLS }
    public record Readiness(CareerSkillInsights.Insights insights, int requiredLevelUnits,
                            int creditedLevelUnits, int remainingLevelUnits,
                            int levelCompletionPercent, Status status, String methodVersion) { }

    public static Readiness calculate(Analysis analysis) {
        var insights = CareerSkillInsights.analyze(analysis);
        int required = analysis.skills().stream().mapToInt(s -> s.requiredLevel()).sum();
        int credited = required - insights.totalGapLevels();
        // Floor, so an incomplete framework can never display 100% on this indicator.
        int completion = 100 * credited / required;
        Status status = insights.achieved() == insights.totalRequired() ? Status.ALL_REQUIREMENTS_MET
                : insights.unconfirmed() == insights.totalRequired() ? Status.NO_CONFIRMED_SKILLS
                : Status.DEVELOPMENT_NEEDED;
        return new Readiness(insights, required, credited, insights.totalGapLevels(),
                completion, status, "level-completion-v1");
    }
}
