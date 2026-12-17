package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.*;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CareerReadinessTest {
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
    private CareerReadiness.Readiness calculate(Gap... skills) {
        return CareerReadiness.calculate(analysis(List.of(skills)));
    }
    @Test void coverageAndCompletionAreDifferent() {
        var r = calculate(skill(1,4,4),skill(2,2,4),skill(3,1,3));
        assertEquals(33,r.insights().coveragePercent()); assertEquals(63,r.levelCompletionPercent());
        assertEquals(11,r.requiredLevelUnits()); assertEquals(7,r.creditedLevelUnits());
        assertEquals(4,r.remainingLevelUnits()); assertEquals(CareerReadiness.Status.DEVELOPMENT_NEEDED,r.status());
    }
    @Test void aboveTargetDoesNotOffsetOtherGaps() {
        var r = calculate(skill(1,5,1),skill(2,0,4));
        assertEquals(20,r.levelCompletionPercent()); assertEquals(1,r.creditedLevelUnits());
        assertEquals(4,r.remainingLevelUnits());
    }
    @Test void allAchieved() {
        var r = calculate(skill(1,5,3),skill(2,4,4));
        assertEquals(100,r.levelCompletionPercent()); assertEquals(0,r.remainingLevelUnits());
        assertEquals(CareerReadiness.Status.ALL_REQUIREMENTS_MET,r.status());
    }
    @Test void noConfirmedSkills() {
        var r = calculate(skill(1,0,5),skill(2,0,2));
        assertEquals(0,r.levelCompletionPercent()); assertEquals(0,r.creditedLevelUnits());
        assertEquals(CareerReadiness.Status.NO_CONFIRMED_SKILLS,r.status());
    }
    @Test void partialConfirmationIsNotNoData() {
        var r = calculate(skill(1,1,5),skill(2,0,5));
        assertEquals(0,r.insights().coveragePercent()); assertEquals(10,r.levelCompletionPercent());
        assertEquals(CareerReadiness.Status.DEVELOPMENT_NEEDED,r.status());
    }
    @Test void roundedCoverageNeverChangesCompletionStatus() {
        var skills = new ArrayList<Gap>();
        for(int i=1;i<=199;i++) skills.add(skill(i,5,5));
        skills.add(skill(200,4,5));
        var r = CareerReadiness.calculate(analysis(skills));
        assertEquals(100,r.insights().coveragePercent()); assertEquals(99,r.levelCompletionPercent());
        assertEquals(1,r.remainingLevelUnits()); assertEquals(CareerReadiness.Status.DEVELOPMENT_NEEDED,r.status());
    }
    @Test void improvementCannotDecreaseCompletionForSameFramework() {
        for (int required=1;required<=5;required++) {
            int last = -1;
            for(int current=0;current<=5;current++) {
                var r=calculate(skill(1,current,required),skill(2,1,4));
                assertTrue(r.levelCompletionPercent()>=last);
                assertTrue(r.levelCompletionPercent()>=0 && r.levelCompletionPercent()<=100);
                assertEquals(r.requiredLevelUnits(),r.creditedLevelUnits()+r.remainingLevelUnits());
                last=r.levelCompletionPercent();
            }
        }
    }
    @Test void rejectsEmptyAndInvalidFramework() {
        assertThrows(IllegalArgumentException.class,()->calculate());
        assertThrows(IllegalArgumentException.class,()->calculate(skill(1,0,0)));
        assertThrows(IllegalArgumentException.class,()->calculate(skill(1,1,4),skill(1,0,4)));
        assertThrows(IllegalArgumentException.class,()->calculate(skill(1,6,4)));
        assertThrows(IllegalArgumentException.class,()->CareerReadiness.calculate(null));
    }
    @Test void rejectsInconsistentCountsAndInactivePosition() {
        var skills=List.of(skill(1,0,4));
        assertThrows(IllegalArgumentException.class,()->CareerReadiness.calculate(new Analysis(new Position(1,"QA",null,true),skills,1,0,100)));
        assertThrows(IllegalArgumentException.class,()->CareerReadiness.calculate(new Analysis(new Position(1,"QA",null,false),skills,0,1,0)));
    }
    @Test void stableVersionAndImmutablePriorities() {
        var r=calculate(skill(1,0,4));
        assertEquals("level-completion-v1",r.methodVersion());
        assertThrows(UnsupportedOperationException.class,()->r.insights().priorities().clear());
    }
}
