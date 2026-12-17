package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CareerCourseRecommendationsTest {
    private CareerLearningPlan.Plan plan(int java, int sql) {
        var skills=List.of(gap(1,java,4),gap(2,sql,3));
        long achieved=skills.stream().filter(s->s.gap()==0).count();
        return CareerLearningPlan.create(new Analysis(new Position(10,"Developer",null,true),skills,achieved,2-achieved,(int)(50*achieved)));
    }
    private Gap gap(long id,int c,int r) {
        return new Gap(id,"Skill "+id,c,r,Math.max(0,r-c),c>=r?State.ACHIEVED:c==0?State.MISSING:State.NEED_IMPROVEMENT);
    }
    private CareerCourseRecommendations.Candidate course(long id,long skill,int level) {
        return new CareerCourseRecommendations.Candidate(id,skill,level,"Course "+id,"https://example.org/course/"+id);
    }
    @Test void matchesOnlyOutstandingSkillAndLevelRange() {
        var r=CareerCourseRecommendations.match(plan(2,3),List.of(course(1,1,2),course(2,1,3),course(3,1,4),course(4,1,5),course(5,2,3),course(6,9,3)));
        assertEquals(2,r.totalCourses()); assertEquals(1,r.skills().size());
        assertEquals(List.of(2L,3L),r.skills().getFirst().courses().stream().map(CareerCourseRecommendations.Course::courseId).toList());
    }
    @Test void nextLevelFirstAndStableIdTieBreak() {
        var r=CareerCourseRecommendations.match(plan(2,3),List.of(course(4,1,4),course(3,1,3),course(2,1,3)));
        var c=r.skills().getFirst().courses();
        assertEquals(List.of(2L,3L,4L),c.stream().map(CareerCourseRecommendations.Course::courseId).toList());
        assertTrue(c.getFirst().nextLevel()); assertEquals(false,c.getLast().nextLevel());
    }
    @Test void limitsAndDeduplicatesCourses() {
        var r=CareerCourseRecommendations.match(plan(2,3),List.of(course(1,1,3),course(1,1,3),course(2,1,3),course(3,1,3),course(4,1,4)));
        assertEquals(3,r.totalCourses());
        assertEquals(List.of(1L,2L,3L),r.skills().getFirst().courses().stream().map(CareerCourseRecommendations.Course::courseId).toList());
    }
    @Test void retainsSkillsWithoutCoursesAndPriority() {
        var r=CareerCourseRecommendations.match(plan(2,0),List.of(course(3,1,4)));
        assertEquals(List.of(2L,1L),r.skills().stream().map(CareerCourseRecommendations.SkillCourses::skillId).toList());
        assertEquals(1,r.skillsWithoutCourses()); assertTrue(r.skills().getFirst().courses().isEmpty());
    }
    @Test void fullyAchievedReturnsEmpty() {
        var r=CareerCourseRecommendations.match(plan(5,3),List.of(course(1,1,4)));
        assertEquals(0,r.totalCourses()); assertEquals(0,r.skillsWithoutCourses()); assertTrue(r.skills().isEmpty());
    }
    @Test void unconfirmedSkillCanMatchFirstLevel() {
        var r=CareerCourseRecommendations.match(plan(0,3),List.of(course(1,1,1)));
        assertTrue(r.skills().getFirst().courses().getFirst().nextLevel());
    }
    @Test void rejectsInvalidResourceLinks() {
        for(String url:List.of("javascript:alert(1)","http://example.org","https://user:pass@example.org","//example.org","https:///bad","https://example.org/invalid space"))
            assertEquals(null,CareerCourseRecommendations.safeUrl(url));
        assertEquals(null,CareerCourseRecommendations.safeUrl(null));
        assertEquals("https://example.org/lesson",CareerCourseRecommendations.safeUrl("https://example.org/lesson"));
    }
    @Test void immutableResultsAndVersion() {
        var r=CareerCourseRecommendations.match(plan(2,3),List.of(course(1,1,3)));
        assertEquals("catalog-match-v1",r.methodVersion());
        assertThrows(UnsupportedOperationException.class,()->r.skills().clear());
        assertThrows(UnsupportedOperationException.class,()->r.skills().getFirst().courses().clear());
    }
}
