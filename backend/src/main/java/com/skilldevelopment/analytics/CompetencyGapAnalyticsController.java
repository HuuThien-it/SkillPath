package com.skilldevelopment.analytics;

import java.time.LocalDate;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Reuses the existing scoped report bean; no additional employee query or external provider. */
@RestController
@RequestMapping("/api/talent-analytics/competency-gaps")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER')")
public class CompetencyGapAnalyticsController {
    private final TalentAnalyticsController analytics;
    public CompetencyGapAnalyticsController(TalentAnalyticsController analytics) { this.analytics=analytics; }
    public record Snapshot(LocalDate asOf,long departmentId,
            List<TalentAnalyticsController.DepartmentOption> departmentOptions,
            CompetencyGapAnalytics.Result gaps) {
        public Snapshot { departmentOptions=List.copyOf(departmentOptions); }
    }
    @GetMapping
    public ResponseEntity<Snapshot> gaps(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="-1") long departmentId) {
        // Calling the Spring-managed bean retains its method authorization and repeatable-read transaction.
        var report=analytics.report(jwt,departmentId,null,null).getBody();
        if (report==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"COMPETENCY_DATA_UNAVAILABLE");
        CompetencyGapAnalytics.Result result;
        try { result=CompetencyGapAnalytics.analyze(report.departments(),report.gaps()); }
        catch (IllegalArgumentException | ArithmeticException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"COMPETENCY_DATA_INCONSISTENT");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Snapshot(report.asOf(),report.departmentId(),report.departmentOptions(),result));
    }
}
