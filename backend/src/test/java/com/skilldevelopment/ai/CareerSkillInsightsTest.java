package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.*;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CareerSkillInsightsTest {
    private Gap skill(long id, int confirmed, int required) {
        int gap = Math.max(0, required - confirmed);
        return new Gap(id, "Skill " + id, confirmed, required, gap,
                gap == 0 ? State.ACHIEVED : confirmed == 0 ? State.MISSING : State.NEED_IMPROVEMENT);
    }
    private Analysis analysis(List<Gap> skills) {
        long achieved = skills.stream().filter(s -> s.status() == State.ACHIEVED).count();
        return new Analysis(new Position(1,"Synthetic Developer",null,true),skills,achieved,
                skills.size()-achieved, skills.isEmpty()?0:(int)Math.round(100.0*achieved/skills.size()));
    }
    @Test void mixedSkills() {
        var result = CareerSkillInsights.analyze(analysis(List.of(skill(1,4,4),skill(2,0,3),skill(3,2,4))));
        assertEquals(3,result.totalRequired()); assertEquals(1,result.achieved());
        assertEquals(1,result.unconfirmed()); assertEquals(1,result.needsImprovement());
        assertEquals(33,result.coveragePercent()); assertEquals(5,result.totalGapLevels());
    }
    @Test void allAchievedIncludingAboveTarget() {
        var r = CareerSkillInsights.analyze(analysis(List.of(skill(1,5,3),skill(2,4,4))));
        assertEquals(100,r.coveragePercent()); assertEquals(0,r.totalGapLevels()); assertTrue(r.priorities().isEmpty());
    }
    @Test void noConfirmedSkills() {
        var r = CareerSkillInsights.analyze(analysis(List.of(skill(1,0,5),skill(2,0,3))));
        assertEquals(0,r.coveragePercent()); assertEquals(2,r.unconfirmed()); assertEquals(0,r.needsImprovement());
        assertEquals(8,r.totalGapLevels());
    }
    @Test void prioritiesAreDeterministicAndOnlyOutstanding() {
        var r = CareerSkillInsights.analyze(analysis(List.of(skill(9,3,5),skill(3,0,2),skill(1,3,5),skill(5,0,4),skill(6,5,5))));
        assertEquals(List.of(5L,1L,9L,3L),r.priorities().stream().map(Gap::skillId).toList());
    }
    @Test void resultIsIndependentOfMutableInput() {
        var list = new ArrayList<>(List.of(skill(1,0,4))); var r = CareerSkillInsights.analyze(analysis(list));
        list.clear(); assertEquals(1,r.priorities().size());
        assertThrows(UnsupportedOperationException.class,()->r.priorities().clear());
    }
    @Test void rejectsEmptyAndDuplicateFrameworks() {
        assertThrows(IllegalArgumentException.class,()->CareerSkillInsights.analyze(analysis(List.of())));
        assertThrows(IllegalArgumentException.class,()->CareerSkillInsights.analyze(analysis(List.of(skill(1,0,4),skill(1,1,3)))));
    }
    @Test void rejectsInvalidLevelsAndStatus() {
        for (Gap g : List.of(skill(1,6,4),skill(1,0,0),skill(1,-1,4),new Gap(1,"Java",1,4,0,State.ACHIEVED))) {
            assertThrows(IllegalArgumentException.class,()->CareerSkillInsights.analyze(analysis(List.of(g))));
        }
    }
    @Test void rejectsInconsistentCountsAndInactivePosition() {
        var list = List.of(skill(1,0,4));
        assertThrows(IllegalArgumentException.class,()->CareerSkillInsights.analyze(new Analysis(new Position(1,"QA",null,true),list,1,0,100)));
        assertThrows(IllegalArgumentException.class,()->CareerSkillInsights.analyze(new Analysis(new Position(1,"QA",null,false),list,0,1,0)));
    }
}
