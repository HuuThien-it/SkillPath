package com.skilldevelopment.ai;

import java.net.URI;
import java.util.Comparator;
import java.util.List;
import java.util.HashMap;
import java.util.ArrayList;

/** Local catalog matching, not a prediction of training success. */
public final class CareerCourseRecommendations {
    private CareerCourseRecommendations() { }
    public static final int MAX_PER_SKILL = 3;
    public record Candidate(long courseId, long skillId, int targetLevel, String title, String resourceUrl) { }
    public record Course(long courseId, int targetLevel, String title, String resourceUrl, boolean nextLevel) { }
    public record SkillCourses(int priority, long skillId, String skillName, int confirmedLevel,
                               int requiredLevel, List<Course> courses) { }
    public record Recommendations(long positionId, String positionName, List<SkillCourses> skills,
                                  int totalCourses, int skillsWithoutCourses, String methodVersion) { }

    public static Recommendations match(CareerLearningPlan.Plan plan, List<Candidate> candidates) {
        var grouped = new HashMap<Long, List<Candidate>>();
        for (var c : candidates) {
            if (c != null && c.courseId() > 0 && c.title() != null && !c.title().isBlank()) {
                grouped.computeIfAbsent(c.skillId(), ignored -> new ArrayList<>()).add(c);
            }
        }
        var skills = plan.skillPlans().stream().map(s -> {
            var seen = new java.util.HashSet<Long>();
            var courses = grouped.getOrDefault(s.skillId(), List.of()).stream()
                    .filter(c -> c.targetLevel() > s.confirmedLevel() && c.targetLevel() <= s.requiredLevel())
                    .sorted(Comparator.comparingInt(Candidate::targetLevel).thenComparingLong(Candidate::courseId))
                    .filter(c -> seen.add(c.courseId())).limit(MAX_PER_SKILL)
                    .map(c -> new Course(c.courseId(), c.targetLevel(), c.title(), safeUrl(c.resourceUrl()),
                            c.targetLevel() == s.confirmedLevel() + 1)).toList();
            return new SkillCourses(s.priority(), s.skillId(), s.skillName(), s.confirmedLevel(), s.requiredLevel(), courses);
        }).toList();
        var insights = plan.readiness().insights();
        return new Recommendations(insights.positionId(), insights.positionName(), skills,
                skills.stream().mapToInt(s -> s.courses().size()).sum(),
                (int) skills.stream().filter(s -> s.courses().isEmpty()).count(), "catalog-match-v1");
    }

    static String safeUrl(String value) {
        if (value == null || value.isBlank() || value.length() > 500) return null;
        try {
            var uri = URI.create(value.strip());
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null
                    ? uri.toString() : null;
        } catch (IllegalArgumentException e) { return null; }
    }
}
