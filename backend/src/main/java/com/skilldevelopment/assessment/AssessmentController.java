package com.skilldevelopment.assessment;

import com.skilldevelopment.assessment.AssessmentCycles.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/assessment-cycles")
@PreAuthorize("hasAnyRole('HR','MANAGER')")
public class AssessmentController {
    private final AssessmentCycles cycles;

    public AssessmentController(AssessmentCycles cycles) { this.cycles = cycles; }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('HR')")
    public Map<String, Long> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Create input) {
        return Map.of("id", cycles.create(jwt.getSubject(), input));
    }

    @GetMapping
    public List<Cycle> list(@AuthenticationPrincipal Jwt jwt,
                           @RequestParam(required=false) @Positive Long cycleId,
                           @RequestParam(defaultValue="0") @Min(0) @Max(1000000) int page,
                           @RequestParam(defaultValue="20") @Min(1) @Max(50) int size) {
        return cycles.list(manager(jwt), cycleId, page, size);
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public List<MyCycle> me(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) @Positive Long cycleId) {
        return cycles.mine(jwt.getSubject(), cycleId);
    }

    @GetMapping("/{id}/members")
    public List<Member> members(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
                                @RequestParam(defaultValue="false") boolean incomplete,
                                @RequestParam(defaultValue="0") @Min(0) @Max(1000000) int page,
                                @RequestParam(defaultValue="20") @Min(1) @Max(50) int size) {
        return cycles.members(manager(jwt), id, incomplete, page, size);
    }

    @GetMapping("/{id}/members/{employee}/reviews")
    public List<Review> history(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
                                @PathVariable @Positive long employee) {
        return cycles.history(manager(jwt), id, employee);
    }

    @PostMapping("/{id}/members/{employee}/reviews")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('MANAGER')")
    public void assess(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id,
                       @PathVariable @Positive long employee, @Valid @RequestBody ReviewInput input) {
        cycles.assess(jwt.getSubject(), id, employee, input);
    }

    private String manager(Jwt jwt) { return "MANAGER".equals(jwt.getClaimAsString("role")) ? jwt.getSubject() : null; }
}
