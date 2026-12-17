package com.skilldevelopment.analytics;

import java.util.*;

/** Aggregate training planning, never enrollment or individual personnel decisions. */
public final class TrainingNeedsRecommendations {
    private TrainingNeedsRecommendations() { }
    public static final String VERSION = "training-needs-v1";
    public static final int MAX_COURSES = 3;
    public record Candidate(long courseId,long skillId,int targetLevel,String title) { }
    public record Course(long courseId,String title,int targetLevel) { }
    public enum Action { REVIEW_CATALOG_COURSES, REVIEW_CATALOG_GAP }
    public record Need(int priority,long skillId,String skill,int requiredLevel,long demand,long missing,
                       long holders,long holderCountDeficit,SkillShortageDetection.Signal signal,
                       Action action,List<Course> courses) {
        public Need { courses=List.copyOf(courses); }
    }
    public record Result(String methodVersion,TeamSkillIntelligence.DataStatus dataStatus,
                         long totalUnmet,long listedUnmet,long unlistedUnmet,int sourceLimit,
                         int groupsWithCourses,int groupsWithoutCourses,List<Need> priorities) {
        public Result { priorities=List.copyOf(priorities); }
    }
    private record Key(long skillId,int level) { }
    public static Result recommend(SkillShortageDetection.Result source,List<Candidate> candidates) {
        Objects.requireNonNull(source); Objects.requireNonNull(candidates);
        var grouped=new HashMap<Key,List<Candidate>>();
        for(var c:candidates) {
            if(c==null || c.courseId()<=0 || c.skillId()<=0 || c.targetLevel()<1 || c.targetLevel()>5
                    || c.title()==null || c.title().isBlank() || c.title().length()>150) continue;
            grouped.computeIfAbsent(new Key(c.skillId(),c.targetLevel()),k->new ArrayList<>()).add(c);
        }
        var needs=new ArrayList<Need>(); int matched=0;
        for(var row:source.priorities()) {
            var seen=new HashSet<Long>();
            var courses=grouped.getOrDefault(new Key(row.skillId(),row.requiredLevel()),List.of()).stream()
                    .sorted(Comparator.comparingLong(Candidate::courseId).thenComparing(Candidate::title))
                    .filter(c->seen.add(c.courseId())).limit(MAX_COURSES)
                    .map(c->new Course(c.courseId(),c.title(),c.targetLevel())).toList();
            if(!courses.isEmpty()) matched++;
            needs.add(new Need(needs.size()+1,row.skillId(),row.skill(),row.requiredLevel(),row.demand(),row.missing(),
                    row.holders(),row.holderCountDeficit(),row.signal(),courses.isEmpty()?Action.REVIEW_CATALOG_GAP:Action.REVIEW_CATALOG_COURSES,courses));
        }
        return new Result(VERSION,source.dataStatus(),source.totalUnmet(),source.listedUnmet(),source.unlistedUnmet(),
                source.sourceLimit(),matched,needs.size()-matched,needs);
    }
}
