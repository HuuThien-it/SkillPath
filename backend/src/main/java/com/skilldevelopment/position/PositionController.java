package com.skilldevelopment.position;

import com.skilldevelopment.position.PositionModels.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/positions")
public class PositionController {
    private final PositionService service;

    public PositionController(PositionService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("hasAnyRole('HR','EMPLOYEE','MANAGER')")
    public List<Position> list(@AuthenticationPrincipal Jwt token) {
        return service.list(!"HR".equals(token.getClaimAsString("role")));
    }

    @GetMapping("/recommendations")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public List<Analysis> recommendations(@AuthenticationPrincipal Jwt token) {
        return service.recommendations(token.getSubject());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('HR')")
    public Framework get(@PathVariable long id) { return service.framework(id); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('HR')")
    public Framework create(@Valid @RequestBody Edit edit) { return service.save(null, edit); }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('HR')")
    public Framework update(@PathVariable long id, @Valid @RequestBody Edit edit) {
        return service.save(id, edit);
    }

    @GetMapping("/{id}/gap")
    @PreAuthorize("hasRole('EMPLOYEE')")
    public Analysis gap(@PathVariable long id, @AuthenticationPrincipal Jwt token) {
        return service.analyze(id, token.getSubject());
    }
}
