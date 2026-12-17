package com.skilldevelopment.analytics;

import java.util.List;
import java.util.ArrayList;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CompetencyGapAnalyticsTest {
    private static TalentAnalyticsController.Department dept(long people,long framework,long requirements,long met) {
        return new TalentAnalyticsController.Department(1,"QA",people,framework,requirements,met,0,0,0,0,0,0,0,0,0);
    }
    private static TalentAnalyticsController.Gap gap(long id,int level,long demand,long missing,long holders) {
        return new TalentAnalyticsController.Gap(id,"Skill "+id,level,demand,missing,holders);
    }
    @Test void calculatesRequirementCoverageAndCounts() {
        var r=CompetencyGapAnalytics.analyze(List.of(dept(5,4,4,3)),List.of(gap(1,4,4,1,4)));
        assertEquals(1L,r.totalUnmet()); assertEquals(1L,r.listedUnmet()); assertEquals(0L,r.unlistedUnmet());
        var row=r.priorities().getFirst(); assertEquals(3L,row.met()); assertEquals(75,row.coveragePercent());
        assertEquals(4L,row.holders()); // holders can include people who do not require the skill.
    }
    @Test void noDataHasNoPriority() {
        var r=CompetencyGapAnalytics.analyze(List.of(),List.of());
        assertEquals(0L,r.totalUnmet()); assertTrue(r.priorities().isEmpty());
        assertEquals(TeamSkillIntelligence.DataStatus.NO_EMPLOYEES,r.dataStatus());
    }
    @Test void fullyMetScarcityIsNotCompetencyGap() {
        var r=CompetencyGapAnalytics.analyze(List.of(dept(1,1,1,1)),List.of(gap(1,3,1,0,1)));
        assertTrue(r.priorities().isEmpty()); assertEquals(0L,r.totalUnmet());
    }
    @Test void preservesUnlistedRequirementsWhenLimited() {
        var gaps=new ArrayList<TalentAnalyticsController.Gap>();
        for(int i=1;i<=20;i++) gaps.add(gap(i,3,1,1,0));
        var r=CompetencyGapAnalytics.analyze(List.of(dept(1,1,25,0)),gaps);
        assertEquals(20L,r.listedUnmet()); assertEquals(5L,r.unlistedUnmet()); assertEquals(20,r.sourceLimit());
        assertThrows(UnsupportedOperationException.class,()->r.priorities().clear());
    }
    @Test void ranksByMissingThenHoldersAndStableKeys() {
        var r=CompetencyGapAnalytics.analyze(List.of(dept(5,5,12,2)),List.of(gap(2,3,3,3,0),gap(1,4,3,3,0),gap(3,2,4,4,1),gap(4,2,2,0,2)));
        assertEquals(List.of(3L,1L,2L),r.priorities().stream().map(CompetencyGapAnalytics.Row::skillId).toList());
    }
    @Test void sameSkillDifferentRequiredLevelsRemainDistinct() {
        var r=CompetencyGapAnalytics.analyze(List.of(dept(4,4,4,1)),List.of(gap(1,2,2,1,2),gap(1,4,2,2,0)));
        assertEquals(2,r.priorities().size()); assertEquals(4,r.priorities().getFirst().requiredLevel());
    }
    @Test void rejectsInvalidRowsAndDuplicates() {
        var d=List.of(dept(3,3,3,1));
        for(var g:List.of(gap(1,0,1,1,0),gap(1,3,1,2,0),gap(1,3,1,0,0),gap(1,3,1,1,4)))
            assertThrows(IllegalArgumentException.class,()->CompetencyGapAnalytics.analyze(d,List.of(g)));
        var g=gap(1,3,1,1,0);
        assertThrows(IllegalArgumentException.class,()->CompetencyGapAnalytics.analyze(d,List.of(g,g)));
    }
    @Test void rejectsTotalsOutsideSummary() {
        assertThrows(IllegalArgumentException.class,()->CompetencyGapAnalytics.analyze(List.of(dept(2,2,2,2)),List.of(gap(1,2,1,1,0))));
    }
}
