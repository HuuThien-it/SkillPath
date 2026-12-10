package com.skilldevelopment.people;

import com.skilldevelopment.people.PeopleSearchService.Page;
import jakarta.validation.constraints.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/people-search")
public class PeopleSearchResource {
    private final PeopleSearchService service;

    public PeopleSearchResource(PeopleSearchService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("hasAnyRole('HR','MANAGER')")
    public Page search(@AuthenticationPrincipal Jwt jwt,
                       @RequestParam @Positive long skillId,
                       @RequestParam(defaultValue = "1") @Min(1) @Max(5) int minLevel,
                       @RequestParam(defaultValue = "") @Size(max = 150) String certificate,
                       @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
                       @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size) {
        return service.search(jwt.getSubject(), jwt.getClaimAsString("role"), skillId, minLevel, certificate, page, size);
    }
}
