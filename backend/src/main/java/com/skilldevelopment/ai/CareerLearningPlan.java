package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.Analysis;
import java.util.List;
import java.util.ArrayList;

/** A read-only proposal based on confirmed skill gaps, not an assigned training plan. */
public final class CareerLearningPlan {
    private CareerLearningPlan() { }
    public enum Focus { BASELINE_REVIEW, LEVEL_UP }
    public enum Action { REVIEW_REQUIREMENTS, PRACTICE, PREPARE_EVIDENCE, REQUEST_REVIEW }
    public record Milestone(int targetLevel, List<Action> actions) { }
    public record SkillPlan(int priority, long skillId, String skillName, int confirmedLevel,
                            int requiredLevel, int gapLevels, Focus focus, List<Milestone> milestones) { }
    public record Plan(CareerReadiness.Readiness readiness, List<SkillPlan> skillPlans,
                       int totalMilestones, String methodVersion) { }

    public static Plan create(Analysis analysis) {
        var readiness = CareerReadiness.calculate(analysis);
        var plans = new ArrayList<SkillPlan>();
        for (var gap : readiness.insights().priorities()) {
            var milestones = new ArrayList<Milestone>();
            for (int level = gap.confirmedLevel() + 1; level <= gap.requiredLevel(); level++) {
                milestones.add(new Milestone(level, List.of(Action.REVIEW_REQUIREMENTS, Action.PRACTICE,
                        Action.PREPARE_EVIDENCE, Action.REQUEST_REVIEW)));
            }
            plans.add(new SkillPlan(plans.size() + 1, gap.skillId(), gap.name(), gap.confirmedLevel(),
                    gap.requiredLevel(), gap.gap(), gap.confirmedLevel() == 0 ? Focus.BASELINE_REVIEW : Focus.LEVEL_UP,
                    List.copyOf(milestones)));
        }
        return new Plan(readiness, List.copyOf(plans), readiness.remainingLevelUnits(), "learning-plan-v1");
    }
}
