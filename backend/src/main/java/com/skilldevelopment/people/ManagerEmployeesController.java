package com.skilldevelopment.people;

import com.skilldevelopment.people.EmployeeDirectory.Page;
import com.skilldevelopment.people.EmployeeDirectory.Profile;
import jakarta.validation.constraints.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/manager/employees")
@PreAuthorize("hasRole('MANAGER')")
public class ManagerEmployeesController {
    private final EmployeeDirectory directory;

    public ManagerEmployeesController(EmployeeDirectory directory) { this.directory = directory; }

    @GetMapping
    public Page list(@AuthenticationPrincipal Jwt jwt,
                     @RequestParam(defaultValue = "") @Size(max = 120) String q,
                     @RequestParam(required = false) @Positive Long positionId,
                     @RequestParam(required = false) @Positive Long skillId,
                     @RequestParam(required = false) @Min(1) @Max(5) Integer minLevel,
                     @RequestParam(defaultValue = "") @Size(max = 120) String certificate,
                     @RequestParam(defaultValue = "0") @Min(0) int page,
                     @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return directory.list(jwt.getSubject(), q, null, positionId, null, skillId, minLevel, certificate, "", page, size);
    }

    @GetMapping("/{id}")
    public Profile profile(@PathVariable @Positive long id, @AuthenticationPrincipal Jwt jwt) {
        return directory.profile(id, jwt.getSubject(), "MANAGER");
    }
}
