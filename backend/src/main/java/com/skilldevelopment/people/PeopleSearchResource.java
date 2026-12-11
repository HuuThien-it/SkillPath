package com.skilldevelopment.people;

import com.skilldevelopment.people.PeopleSearchService.Criteria;
import com.skilldevelopment.people.PeopleSearchService.Page;
import com.skilldevelopment.people.PeopleSearchService.Saved;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/people-search")
@PreAuthorize("hasAnyRole('HR','MANAGER')")
public class PeopleSearchResource {
    private final PeopleSearchService service;

    public PeopleSearchResource(PeopleSearchService service) { this.service = service; }

    @GetMapping
    public Page search(@AuthenticationPrincipal Jwt jwt, @Valid @ModelAttribute Criteria criteria,
                       @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
                       @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size) {
        return service.search(jwt.getSubject(), jwt.getClaimAsString("role"), criteria, page, size);
    }

    @GetMapping("/export")
    public ResponseEntity<String> export(@AuthenticationPrincipal Jwt jwt, @Valid @ModelAttribute Criteria criteria) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=skillpath-people.csv")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.export(jwt.getSubject(), jwt.getClaimAsString("role"), criteria));
    }

    @GetMapping("/saved")
    public List<Saved> saved(@AuthenticationPrincipal Jwt jwt,
                             @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page) {
        return service.saved(jwt.getSubject(), page);
    }

    public record SaveRequest(@NotBlank @Size(max=100) String label, @NotNull @Valid Criteria criteria) { }

    @PostMapping("/saved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SaveRequest body) {
        service.save(jwt.getSubject(), body.label(), body.criteria());
    }

    @DeleteMapping("/saved/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id) {
        service.delete(jwt.getSubject(), id);
    }
}
