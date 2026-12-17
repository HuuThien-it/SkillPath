package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CareerCoachTest {
    private Gap skill(long id,int current,int required) {
        int gap=Math.max(0,required-current);
        return new Gap(id,"Skill "+id,current,required,gap,gap==0?State.ACHIEVED:current==0?State.MISSING:State.NEED_IMPROVEMENT);
    }
    private Analysis analysis(Gap... skills) {
        var rows=List.of(skills); long achieved=rows.stream().filter(s->s.gap()==0).count();
        return new Analysis(new Position(1,"Synthetic QA",null,true),rows,achieved,rows.size()-achieved,(int)Math.round(100.0*achieved/rows.size()));
    }
    private CareerCoach.Snapshot snapshot(Analysis a,CareerCourseRecommendations.Candidate... rows) {
        var plan=CareerLearningPlan.create(a);
        return CareerCoach.assemble(a,plan,CareerCourseRecommendations.match(plan,List.of(rows)));
    }
    @Test void consistentSnapshotAndPriority() {
        var s=snapshot(analysis(skill(1,4,4),skill(2,2,4),skill(3,0,4)));
        assertEquals(3,s.skills().size()); assertEquals(33,s.learningPlan().readiness().insights().coveragePercent());
        assertEquals(50,s.learningPlan().readiness().levelCompletionPercent());
        assertEquals(6,s.learningPlan().totalMilestones()); assertEquals(3L,s.guidance().prioritySkillId());
        assertEquals(1,s.guidance().nextLevel()); assertEquals(CareerCoach.NextAction.REVIEW_BASELINE,s.guidance().nextAction());
    }
    @Test void achievedHasNoPriority() {
        var s=snapshot(analysis(skill(1,5,4)));
        assertEquals(CareerCoach.NextAction.MAINTAIN,s.guidance().nextAction());
        assertEquals(null,s.guidance().prioritySkillId()); assertEquals(null,s.guidance().nextLevel());
        assertTrue(s.courses().skills().isEmpty());
    }
    @Test void confirmedSkillSuggestsNextLevel() {
        var s=snapshot(analysis(skill(1,2,4)),new CareerCourseRecommendations.Candidate(10,1,3,"QA",null));
        assertEquals(CareerCoach.NextAction.PRACTICE_NEXT_LEVEL,s.guidance().nextAction());
        assertEquals(3,s.guidance().nextLevel()); assertTrue(s.guidance().catalogNotice().contains("cấp tiếp theo"));
    }
    @Test void higherTargetIsNotNextLevel() {
        var s=snapshot(analysis(skill(1,1,4)),new CareerCourseRecommendations.Candidate(10,1,4,"QA",null));
        assertTrue(s.guidance().catalogNotice().contains("cấp cao hơn"));
    }
    @Test void missingCourseIsExplicitAndNoProvider() {
        var s=snapshot(analysis(skill(1,0,4)));
        assertTrue(s.guidance().catalogNotice().contains("Chưa có khóa học"));
        assertTrue(s.notice().contains("Không gửi dữ liệu này tới Gemini"));
        assertEquals(0,s.courses().totalCourses());
    }
    @Test void rejectsInconsistentCatalog() {
        var a=analysis(skill(1,1,4)); var p=CareerLearningPlan.create(a);
        var bad=CareerCourseRecommendations.match(CareerLearningPlan.create(analysis(skill(2,1,4))),List.of());
        assertThrows(IllegalArgumentException.class,()->CareerCoach.assemble(a,p,bad));
    }
}
