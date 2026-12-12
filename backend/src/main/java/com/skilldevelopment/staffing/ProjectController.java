package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/staffing/projects")
public class ProjectController {
    private static final String BROWSE = "hasAnyRole('HR','MANAGER','EMPLOYEE')";
    private static final String HR = "hasRole('HR')";

    private final ProjectService projects;

    ProjectController(ProjectService projects) { this.projects = projects; }

    @GetMapping
    @PreAuthorize(BROWSE)
    public Page<Project> list(@AuthenticationPrincipal Jwt token, @RequestParam(required = false) ProjectStatus status,
                              @RequestParam(defaultValue = "") @Size(max = 150) String search,
                              @Valid @ModelAttribute Paging paging) {
        return projects.list(token, status, search, paging);
    }

    @GetMapping("/{id}")
    @PreAuthorize(BROWSE)
    public ProjectDetails details(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id) {
        return projects.details(token, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(HR)
    public Project create(@AuthenticationPrincipal Jwt token, @Valid @RequestBody ProjectInput input) {
        return projects.save(token, null, input);
    }

    @PutMapping("/{id}")
    @PreAuthorize(HR)
    public Project update(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                          @Valid @RequestBody ProjectInput input) {
        return projects.save(token, id, input);
    }

    @PutMapping("/{id}/status")
    @PreAuthorize(HR)
    public Project transition(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                              @Valid @RequestBody Transition input) {
        return projects.transition(token, id, input);
    }

    @PostMapping("/{id}/roles")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(HR)
    public RoleDetails createRole(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                  @Valid @RequestBody RoleInput input) {
        return projects.saveRole(token, id, null, input);
    }

    @PutMapping("/{id}/roles/{role}")
    @PreAuthorize(HR)
    public RoleDetails updateRole(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                  @PathVariable @Positive long role, @Valid @RequestBody RoleInput input) {
        return projects.saveRole(token, id, role, input);
    }
}
