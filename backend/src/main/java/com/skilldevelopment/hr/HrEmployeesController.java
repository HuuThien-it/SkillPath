package com.skilldevelopment.hr;

import com.skilldevelopment.people.EmployeeDirectory;
import com.skilldevelopment.people.EmployeeDirectory.*;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/hr")
@PreAuthorize("hasRole('HR')")
public class HrEmployeesController {
    private final EmployeeDirectory directory;

    public HrEmployeesController(EmployeeDirectory directory) { this.directory = directory; }

    @GetMapping("/departments")
    public List<Department> departments() { return directory.departments(); }

    @GetMapping("/employees")
    public Page list(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                     @RequestParam(required = false) @PositiveOrZero Long departmentId,
                     @RequestParam(required = false) @Positive Long positionId,
                     @RequestParam(required = false) Boolean active,
                     @RequestParam(defaultValue = "") @Size(max = 120) String project,
                     @RequestParam(defaultValue = "0") @Min(0) int page,
                     @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return directory.list(null, q, departmentId, positionId, active, null, null, "", project, page, size);
    }

    @GetMapping("/employees/{id}")
    public Profile profile(@PathVariable @Positive long id, @AuthenticationPrincipal Jwt jwt) {
        return directory.profile(id, jwt.getSubject(), "HR");
    }
}
