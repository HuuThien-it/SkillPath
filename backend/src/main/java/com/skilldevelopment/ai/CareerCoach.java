package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.Analysis;
import com.skilldevelopment.position.PositionModels.Gap;
import java.util.List;

/** Explainable, local personal guidance. No generative model or write access. */
public final class CareerCoach {
    private CareerCoach() { }
    public enum NextAction { MAINTAIN, REVIEW_BASELINE, PRACTICE_NEXT_LEVEL }
    public record Guidance(NextAction nextAction, Long prioritySkillId, Integer nextLevel,
                           String summary, String nextStep, String catalogNotice) { }
    public record Snapshot(long positionId, String positionName, List<Gap> skills,
                           CareerLearningPlan.Plan learningPlan,
                           CareerCourseRecommendations.Recommendations courses,
                           Guidance guidance, String methodVersion, String notice) { }

    static Snapshot assemble(Analysis analysis, CareerLearningPlan.Plan plan,
                             CareerCourseRecommendations.Recommendations courses) {
        var r=plan.readiness(); var i=r.insights();
        // All parts are derived from one analysis and one catalog read in the controller transaction.
        if (analysis.position().id()!=i.positionId() || courses.positionId()!=i.positionId()
                || courses.skills().size()!=plan.skillPlans().size()) throw new IllegalArgumentException("Inconsistent snapshot");
        for(int n=0;n<plan.skillPlans().size();n++) {
            var p=plan.skillPlans().get(n); var c=courses.skills().get(n);
            if(p.skillId()!=c.skillId() || p.confirmedLevel()!=c.confirmedLevel() || p.requiredLevel()!=c.requiredLevel())
                throw new IllegalArgumentException("Inconsistent catalog scope");
        }
        String summary="Đã đạt "+i.achieved()+"/"+i.totalRequired()+" kỹ năng yêu cầu; mức hoàn thành cấp độ "+r.levelCompletionPercent()+"%.";
        Guidance guidance;
        if(plan.skillPlans().isEmpty()) {
            guidance=new Guidance(NextAction.MAINTAIN,null,null,summary,
                    "Duy trì kỹ năng, cập nhật minh chứng và trao đổi mục tiêu phát triển mới.",
                    "Không cần đề xuất khóa học để bù khoảng cách hiện tại.");
        } else {
            var p=plan.skillPlans().getFirst(); var c=courses.skills().getFirst();
            int next=p.confirmedLevel()+1;
            boolean baseline=p.confirmedLevel()==0;
            String step=(baseline?"Rà soát năng lực và minh chứng hiện có cho ":"Thực hành ")+p.skillName()
                    +" hướng đến cấp "+next+"; chuẩn bị minh chứng và đề nghị đánh giá theo quy trình.";
            String catalog=c.courses().isEmpty()?"Chưa có khóa học phù hợp cho kỹ năng ưu tiên. Hãy trao đổi với HR hoặc Manager."
                    :c.courses().stream().anyMatch(CareerCourseRecommendations.Course::nextLevel)
                    ?"Danh mục có khóa học hướng đến cấp tiếp theo của kỹ năng ưu tiên."
                    :"Có khóa học hướng đến cấp cao hơn; hãy đối chiếu yêu cầu trước khi học.";
            guidance=new Guidance(baseline?NextAction.REVIEW_BASELINE:NextAction.PRACTICE_NEXT_LEVEL,
                    p.skillId(),next,summary,step,catalog);
        }
        return new Snapshot(i.positionId(),i.positionName(),List.copyOf(analysis.skills()),plan,courses,guidance,
                "career-coach-local-v1","Gợi ý phát triển cá nhân theo quy tắc nội bộ; không phải quyết định tuyển dụng, công nhận kỹ năng hay đăng ký đào tạo. Không gửi dữ liệu này tới Gemini.");
    }
}
