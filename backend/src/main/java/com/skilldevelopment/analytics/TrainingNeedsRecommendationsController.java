package com.skilldevelopment.analytics;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/talent-analytics/training-needs")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER')")
public class TrainingNeedsRecommendationsController {
    private final TalentAnalyticsController analytics;
    private final JdbcTemplate jdbc;
    public TrainingNeedsRecommendationsController(TalentAnalyticsController analytics,JdbcTemplate jdbc) {
        this.analytics=analytics; this.jdbc=jdbc;
    }
    public record Snapshot(LocalDate asOf,long departmentId,List<TalentAnalyticsController.DepartmentOption> departmentOptions,
                           TrainingNeedsRecommendations.Result trainingNeeds) {
        public Snapshot { departmentOptions=List.copyOf(departmentOptions); }
    }
    @GetMapping
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ResponseEntity<Snapshot> trainingNeeds(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="-1") long departmentId) {
        var report=analytics.report(jwt,departmentId,null,null).getBody();
        if(report==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"TRAINING_NEEDS_DATA_UNAVAILABLE");
        SkillShortageDetection.Result shortages;
        try { shortages=SkillShortageDetection.analyze(report.departments(),report.gaps()); }
        catch(IllegalArgumentException | ArithmeticException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"TRAINING_NEEDS_DATA_INCONSISTENT");
        }
        // Bind every key; at most 20 keys, at most 3 courses per key. No employee identifiers in catalog query.
        List<TrainingNeedsRecommendations.Candidate> candidates=List.of();
        if(!shortages.priorities().isEmpty()) {
            var predicate=String.join(" OR ",Collections.nCopies(shortages.priorities().size(),"(c.skill_id=? AND c.target_level=?)"));
            var args=new ArrayList<Object>();
            for(var row:shortages.priorities()) { args.add(row.skillId()); args.add(row.requiredLevel()); }
            args.add(TrainingNeedsRecommendations.MAX_COURSES);
            var sql="""
                SELECT course_id,skill_id,target_level,title FROM (
                    SELECT c.id AS course_id,c.skill_id,c.target_level,c.title,
                        ROW_NUMBER() OVER (PARTITION BY c.skill_id,c.target_level ORDER BY c.id) AS row_num
                    FROM skill_courses c JOIN skills s ON s.id=c.skill_id AND s.active=TRUE
                    WHERE c.active=TRUE AND (
                """+predicate+"""
                    )
                ) ranked WHERE row_num<=? ORDER BY skill_id,target_level,course_id
                """;
            candidates=jdbc.query(sql,(rs,n)->new TrainingNeedsRecommendations.Candidate(rs.getLong("course_id"),rs.getLong("skill_id"),rs.getInt("target_level"),rs.getString("title")),args.toArray());
        }
        var result=TrainingNeedsRecommendations.recommend(shortages,candidates);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Snapshot(report.asOf(),report.departmentId(),report.departmentOptions(),result));
    }
}
