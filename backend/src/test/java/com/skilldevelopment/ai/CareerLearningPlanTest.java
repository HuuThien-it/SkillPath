package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.*;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CareerLearningPlanTest {
    private Gap skill(long id, int confirmed, int required) {
        int gap = Math.max(0, required - confirmed);
        return new Gap(id, "Skill " + id, confirmed, required, gap,
                gap == 0 ? State.ACHIEVED : confirmed == 0 ? State.MISSING : State.NEED_IMPROVEMENT);
    }
    private Analysis analysis(List<Gap> skills) {
        long achieved = skills.stream().filter(s -> s.status() == State.ACHIEVED).count();
        return new Analysis(new Position(1,"Synthetic Developer",null,true),skills,achieved,
                skills.size()-achieved,skills.isEmpty()?0:(int)Math.round(100.0*achieved/skills.size()));
    }
    private CareerLearningPlan.Plan plan(Gap... skills) {
        return CareerLearningPlan.create(analysis(List.of(skills)));
    }
    @Test void onlyOutstandingSkillsArePlanned() {
        var p=plan(skill(1,5,4),skill(2,2,4),skill(3,0,3));
        assertEquals(List.of(3L,2L),p.skillPlans().stream().map(CareerLearningPlan.SkillPlan::skillId).toList());
        assertEquals(5,p.totalMilestones());
        assertEquals(1,p.skillPlans().getFirst().priority());
        assertEquals(2,p.skillPlans().getLast().priority());
    }
    @Test void nextLevelsAreConsecutiveAndBounded() {
        var s=plan(skill(1,2,5)).skillPlans().getFirst();
        assertEquals(List.of(3,4,5),s.milestones().stream().map(CareerLearningPlan.Milestone::targetLevel).toList());
        assertEquals(CareerLearningPlan.Focus.LEVEL_UP,s.focus());
        assertEquals(2,s.confirmedLevel()); assertEquals(5,s.requiredLevel());
    }
    @Test void unconfirmedMeansReviewBaselineNotNoAbility() {
        var s=plan(skill(1,0,2)).skillPlans().getFirst();
        assertEquals(CareerLearningPlan.Focus.BASELINE_REVIEW,s.focus());
        assertEquals(List.of(1,2),s.milestones().stream().map(CareerLearningPlan.Milestone::targetLevel).toList());
    }
    @Test void eachMilestoneIncludesReviewAndEvidence() {
        var s=plan(skill(1,0,3)).skillPlans().getFirst();
        for(var m:s.milestones()) assertEquals(List.of(CareerLearningPlan.Action.REVIEW_REQUIREMENTS,
                CareerLearningPlan.Action.PRACTICE,CareerLearningPlan.Action.PREPARE_EVIDENCE,
                CareerLearningPlan.Action.REQUEST_REVIEW),m.actions());
    }
    @Test void noPlanForFullyAchievedFramework() {
        var p=plan(skill(1,5,4),skill(2,3,3));
        assertTrue(p.skillPlans().isEmpty()); assertEquals(0,p.totalMilestones());
        assertEquals(CareerReadiness.Status.ALL_REQUIREMENTS_MET,p.readiness().status());
    }
    @Test void deterministicPriorityAndTieBreak() {
        var a=skill(10,1,3); var b=skill(3,2,4); var c=skill(2,2,4);
        var p=plan(a,b,c);
        assertEquals(List.of(2L,3L,10L),p.skillPlans().stream().map(CareerLearningPlan.SkillPlan::skillId).toList());
        assertEquals(p,plan(c,a,b));
    }
    @Test void boundedTotalAndImmutableLists() {
        var skills=new ArrayList<Gap>(); for(int i=1;i<=200;i++) skills.add(skill(i,0,5));
        var p=CareerLearningPlan.create(analysis(skills));
        assertEquals(1000,p.totalMilestones());
        assertEquals(1000,p.skillPlans().stream().mapToInt(s->s.milestones().size()).sum());
        assertThrows(UnsupportedOperationException.class,()->p.skillPlans().clear());
        assertThrows(UnsupportedOperationException.class,()->p.skillPlans().getFirst().milestones().clear());
        assertThrows(UnsupportedOperationException.class,()->p.skillPlans().getFirst().milestones().getFirst().actions().clear());
        assertEquals("learning-plan-v1",p.methodVersion());
    }
    @Test void inconsistentOrEmptyInputsFailClosed() {
        assertThrows(IllegalArgumentException.class,()->plan());
        assertThrows(IllegalArgumentException.class,()->plan(skill(1,1,4),skill(1,2,4)));
        assertThrows(IllegalArgumentException.class,()->plan(skill(1,6,4)));
        assertThrows(IllegalArgumentException.class,()->CareerLearningPlan.create(null));
    }
}
