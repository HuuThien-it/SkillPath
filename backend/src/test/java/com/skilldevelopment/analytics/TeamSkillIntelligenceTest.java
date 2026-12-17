package com.skilldevelopment.analytics;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TeamSkillIntelligenceTest {
    private static TalentAnalyticsController.Department dept(long id,long people,long framework,long required,long met) {
        return new TalentAnalyticsController.Department(id,"QA team "+id,people,framework,required,met,
                0,0,0,0,0,people,0,0,0);
    }
    @Test void emptyScopeHasUnknownRates() {
        var m=TeamSkillIntelligence.analyze(List.of()).summary();
        assertEquals(TeamSkillIntelligence.DataStatus.NO_EMPLOYEES,m.dataStatus());
        assertNull(m.coveragePercent()); assertNull(m.frameworkPercent());
        assertEquals(0L,m.employees());
    }
    @Test void noFrameworkIsNotZeroCoverage() {
        var m=TeamSkillIntelligence.analyze(List.of(dept(0,5,0,0,0))).summary();
        assertEquals(TeamSkillIntelligence.DataStatus.NO_FRAMEWORK,m.dataStatus());
        assertNull(m.coveragePercent()); assertEquals(Integer.valueOf(0),m.frameworkPercent());
        assertEquals(5L,m.employeesWithoutFramework());
    }
    @Test void weightedCoverageNotAverageOfDepartments() {
        var r=TeamSkillIntelligence.analyze(List.of(dept(1,1,1,1,1),dept(2,9,9,9,0)));
        assertEquals(Integer.valueOf(10),r.summary().coveragePercent());
        assertEquals(Integer.valueOf(100),r.summary().frameworkPercent());
        assertEquals(9L,r.summary().unmet());
        assertEquals(Integer.valueOf(100),r.departments().getFirst().metrics().coveragePercent());
    }
    @Test void partialFrameworkIsDistinctFromFullCoverage() {
        var m=TeamSkillIntelligence.analyze(List.of(dept(1,4,3,6,6))).summary();
        assertEquals(Integer.valueOf(100),m.coveragePercent()); assertEquals(Integer.valueOf(75),m.frameworkPercent());
        assertEquals(1L,m.employeesWithoutFramework());
        assertEquals(TeamSkillIntelligence.DataStatus.PARTIAL_FRAMEWORK,m.dataStatus());
    }
    @Test void floorNeverShowsFullCoverageWithUnmetRequirements() {
        var m=TeamSkillIntelligence.analyze(List.of(dept(1,2,2,200,199))).summary();
        assertEquals(Integer.valueOf(99),m.coveragePercent());
        assertEquals(TeamSkillIntelligence.DataStatus.ALL_FRAMEWORKS,m.dataStatus());
    }
    @Test void rejectsInvalidAndDuplicateDepartmentRows() {
        for(var d:List.of(dept(-1,1,1,1,1),dept(1,0,0,0,0),dept(1,1,2,2,2),
                dept(1,1,0,1,0),dept(1,2,2,1,1),dept(1,1,1,1,2),dept(1,1,1,1,-1)))
            assertThrows(IllegalArgumentException.class,()->TeamSkillIntelligence.analyze(List.of(d)));
        var d=dept(1,1,1,1,1);
        assertThrows(IllegalArgumentException.class,()->TeamSkillIntelligence.analyze(List.of(d,d)));
    }
    @Test void handlesLargeCountsAndRejectsOverflow() {
        var d=dept(1,Long.MAX_VALUE,Long.MAX_VALUE,Long.MAX_VALUE,Long.MAX_VALUE-1);
        assertEquals(Integer.valueOf(99),TeamSkillIntelligence.analyze(List.of(d)).summary().coveragePercent());
        assertThrows(ArithmeticException.class,()->TeamSkillIntelligence.analyze(List.of(d,dept(2,1,1,1,1))));
    }
    @Test void immutableAndVersionedResults() {
        var input=new ArrayList<>(List.of(dept(1,1,1,1,1)));
        var r=TeamSkillIntelligence.analyze(input); input.clear();
        assertEquals("team-coverage-v1",r.methodVersion()); assertEquals(1,r.departments().size());
        assertThrows(UnsupportedOperationException.class,()->r.departments().clear());
    }
}
