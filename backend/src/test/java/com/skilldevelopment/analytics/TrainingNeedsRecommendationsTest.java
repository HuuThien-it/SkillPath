package com.skilldevelopment.analytics;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class TrainingNeedsRecommendationsTest {
    private static SkillShortageDetection.Result source(long employees,long framework,long requirements,long met,TalentAnalyticsController.Gap... gaps) {
        var d=new TalentAnalyticsController.Department(1,"Synthetic team",employees,framework,requirements,met,0,0,0,0,0,0,0,0,0);
        return SkillShortageDetection.analyze(List.of(d),List.of(gaps));
    }
    private static TalentAnalyticsController.Gap gap(long id,int level,long demand,long missing,long holders) {
        return new TalentAnalyticsController.Gap(id,"Skill "+id,level,demand,missing,holders);
    }
    private static TrainingNeedsRecommendations.Candidate c(long id,long skill,int level) {
        return new TrainingNeedsRecommendations.Candidate(id,skill,level,"Course "+id);
    }
    @Test void matchesExactSkillAndTargetLevel() {
        var r=TrainingNeedsRecommendations.recommend(source(3,3,3,1,gap(1,4,3,2,1)),List.of(c(1,1,4),c(2,1,3),c(3,2,4),c(4,1,5)));
        assertEquals(List.of(1L),r.priorities().getFirst().courses().stream().map(TrainingNeedsRecommendations.Course::courseId).toList());
        assertEquals(TrainingNeedsRecommendations.Action.REVIEW_CATALOG_COURSES,r.priorities().getFirst().action()); assertEquals(1,r.groupsWithCourses());
    }
    @Test void retainsUnmatchedNeeds() {
        var r=TrainingNeedsRecommendations.recommend(source(3,3,3,1,gap(1,4,3,2,1)),List.of(c(1,1,2)));
        assertEquals(1,r.groupsWithoutCourses()); assertEquals(2L,r.totalUnmet());
        assertEquals(TrainingNeedsRecommendations.Action.REVIEW_CATALOG_GAP,r.priorities().getFirst().action());
    }
    @Test void deterministicCapAndDeduplication() {
        var r=TrainingNeedsRecommendations.recommend(source(3,3,3,1,gap(1,4,3,2,1)),List.of(c(5,1,4),c(2,1,4),c(1,1,4),c(1,1,4),c(3,1,4)));
        assertEquals(List.of(1L,2L,3L),r.priorities().getFirst().courses().stream().map(TrainingNeedsRecommendations.Course::courseId).toList());
    }
    @Test void preservesPriorityAndSignalEvenWithEnoughHolders() {
        var r=TrainingNeedsRecommendations.recommend(source(5,4,8,2,gap(1,4,4,3,5),gap(2,3,4,3,1)),List.of(c(5,1,4)));
        assertEquals(2L,r.priorities().getFirst().skillId()); assertEquals(2,r.priorities().getLast().priority());
        assertEquals(SkillShortageDetection.Signal.GAP_WITHOUT_HOLDER_COUNT_DEFICIT,r.priorities().getLast().signal());
    }
    @Test void preservesUnlistedCounts() {
        var gaps=new TalentAnalyticsController.Gap[20]; for(int i=0;i<20;i++)gaps[i]=gap(i+1,2,1,1,0);
        var r=TrainingNeedsRecommendations.recommend(source(1,1,23,0,gaps),List.of());
        assertEquals(3L,r.unlistedUnmet()); assertEquals(20,r.groupsWithoutCourses());
    }
    @Test void emptyAndFullyMetScopesNoRecommendations() {
        for(var s:List.of(source(3,0,0,0),source(3,3,3,3,gap(1,4,3,0,3)))) {
            var r=TrainingNeedsRecommendations.recommend(s,List.of(c(1,1,4)));
            assertTrue(r.priorities().isEmpty()); assertEquals(0,r.groupsWithCourses()); assertEquals(s.dataStatus(),r.dataStatus());
        }
    }
    @Test void invalidCatalogRowsNotSuggested() {
        var r=TrainingNeedsRecommendations.recommend(source(3,3,3,1,gap(1,4,3,2,1)),Arrays.asList(null,c(0,1,4),new TrainingNeedsRecommendations.Candidate(1,1,4," "),c(2,1,0)));
        assertTrue(r.priorities().getFirst().courses().isEmpty());
    }
    @Test void immutableResults() {
        var r=TrainingNeedsRecommendations.recommend(source(3,3,3,1,gap(1,4,3,2,1)),List.of(c(1,1,4)));
        assertThrows(UnsupportedOperationException.class,()->r.priorities().clear());
        assertThrows(UnsupportedOperationException.class,()->r.priorities().getFirst().courses().clear());
    }
}
