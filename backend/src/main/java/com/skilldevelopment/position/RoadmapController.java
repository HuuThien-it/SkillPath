package com.skilldevelopment.position;

import com.skilldevelopment.position.RoadmapService.Roadmap;
import com.skilldevelopment.position.RoadmapService.Target;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/roadmaps")
public class RoadmapController {
    private final RoadmapService service;

    public RoadmapController(RoadmapService service) { this.service = service; }

    public record Create(@NotNull @Positive Long positionId) { }
    public record Update(@NotNull @Min(0) @Max(100) Integer progress, @NotNull @PositiveOrZero Long version) { }

    @GetMapping
    @PreAuthorize("hasRole('EMPLOYEE')")
    public List<Target> mine(@AuthenticationPrincipal Jwt jwt) { return service.list(jwt.getSubject()); }

    @PostMapping
    @PreAuthorize("hasRole('EMPLOYEE')")
    public Roadmap create(@Valid @RequestBody Create request, @AuthenticationPrincipal Jwt jwt) {
        return service.create(jwt.getSubject(), request.positionId());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE','MANAGER','HR')")
    public Roadmap get(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(id, jwt.getSubject(), jwt.getClaimAsString("role"));
    }

    @GetMapping("/employees/{employeeId}")
    @PreAuthorize("hasAnyRole('MANAGER','HR')")
    public List<Target> listForEmployee(@PathVariable long employeeId, @AuthenticationPrincipal Jwt jwt) {
        return service.forEmployee(employeeId, jwt.getSubject(), jwt.getClaimAsString("role"));
    }

    @PutMapping("/{id}/steps/{stepId}")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public Roadmap change(@PathVariable long id, @PathVariable long stepId, @Valid @RequestBody Update request,
                          @AuthenticationPrincipal Jwt jwt) {
        return service.change(id, stepId, jwt.getSubject(), request.progress(), request.version());
    }
}
