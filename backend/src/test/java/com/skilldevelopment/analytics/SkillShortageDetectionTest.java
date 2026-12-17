package com.skilldevelopment.analytics;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class SkillShortageDetectionTest {
    private static TalentAnalyticsController.Department dept(long people,long framework,long requirements,long met) {
        return new TalentAnalyticsController.Department(1,"QA",people,framework,requirements,met,0,0,0,0,0,0,0,0,0);
    }
    private static TalentAnalyticsController.Gap gap(long id,int level,long demand,long missing,long holders) {
        return new TalentAnalyticsController.Gap(id,"Skill "+id,level,demand,missing,holders);
    }
    @Test void identifiesHolderDeficit() {
        var r=SkillShortageDetection.analyze(List.of(dept(8,5,5,2)),List.of(gap(1,4,5,3,3)));
        var row=r.priorities().getFirst();
        assertEquals(2L,row.holderCountDeficit()); assertEquals(3L,row.missing());
        assertEquals(SkillShortageDetection.Signal.HOLDER_COUNT_DEFICIT,row.signal());
        assertEquals(1,r.groupsWithHolderDeficit());
    }
    @Test void enoughHoldersDoesNotEraseGap() {
        var r=SkillShortageDetection.analyze(List.of(dept(8,4,4,1)),List.of(gap(1,3,4,3,6)));
        assertEquals(0L,r.priorities().getFirst().holderCountDeficit());
        assertEquals(SkillShortageDetection.Signal.GAP_WITHOUT_HOLDER_COUNT_DEFICIT,r.priorities().getFirst().signal());
        assertEquals(3L,r.totalUnmet()); assertEquals(1,r.groupsWithoutHolderDeficit());
    }
    @Test void noEmployeesAndNoFrameworkAreNotShortages() {
        for(var r:List.of(SkillShortageDetection.analyze(List.of(),List.of()),SkillShortageDetection.analyze(List.of(dept(3,0,0,0)),List.of()))) {
            assertTrue(r.priorities().isEmpty()); assertEquals(0,r.groupsWithHolderDeficit());
        }
    }
    @Test void fullyMetNotFlagged() {
        var r=SkillShortageDetection.analyze(List.of(dept(3,3,3,3)),List.of(gap(1,2,3,0,3)));
        assertTrue(r.priorities().isEmpty());
    }
    @Test void preservesTruncationAndDoesNotInventUnlistedSignals() {
        var gaps=new ArrayList<TalentAnalyticsController.Gap>();
        for(int i=1;i<=20;i++) gaps.add(gap(i,2,1,1,0));
        var r=SkillShortageDetection.analyze(List.of(dept(1,1,25,0)),gaps);
        assertEquals(20,r.groupsWithHolderDeficit()); assertEquals(5L,r.unlistedUnmet());
        assertEquals(20,r.sourceLimit()); assertThrows(UnsupportedOperationException.class,()->r.priorities().clear());
    }
    @Test void deterministicOrderAndSeparateLevels() {
        var r=SkillShortageDetection.analyze(List.of(dept(6,6,12,2)),List.of(gap(2,3,3,3,1),gap(1,4,3,3,1),gap(1,2,4,4,3),gap(4,2,2,0,2)));
        assertEquals(List.of(1L,2L,1L),r.priorities().stream().map(SkillShortageDetection.Row::skillId).toList());
        assertEquals(4,r.priorities().getFirst().requiredLevel());
    }
    @Test void rejectsInconsistentHolderCounts() {
        assertThrows(IllegalArgumentException.class,()->SkillShortageDetection.analyze(List.of(dept(4,4,4,3)),List.of(gap(1,4,4,1,2))));
    }
    @Test void handlesLargeCountsWithoutOverflow() {
        long n=Long.MAX_VALUE;
        var r=SkillShortageDetection.analyze(List.of(dept(n,n,n,0)),List.of(gap(1,5,n,n,0)));
        assertEquals(n,r.priorities().getFirst().holderCountDeficit());
    }
}
