package com.skilldevelopment.people;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/my/projects")
@PreAuthorize("hasRole('EMPLOYEE')")
public class MyProjectsController {
    private final EmployeeProjects projects;

    public MyProjectsController(EmployeeProjects projects) { this.projects = projects; }

    @GetMapping
    public List<EmployeeProjects.Project> list(@AuthenticationPrincipal Jwt token) {
        return projects.list(projects.employeeId(token.getSubject()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void create(@AuthenticationPrincipal Jwt token, @Valid @RequestBody EmployeeProjects.Details details) {
        projects.create(token.getSubject(), details);
    }

    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                       @Valid @RequestBody EmployeeProjects.Details details) {
        projects.update(token.getSubject(), id, details);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                       @RequestParam @PositiveOrZero long version) {
        projects.delete(token.getSubject(), id, version);
    }
}
