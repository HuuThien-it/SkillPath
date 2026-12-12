package com.skilldevelopment.matrix;

import com.skilldevelopment.matrix.MatrixModels.Filter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/skill-matrix")
@PreAuthorize("hasAnyRole('ADMIN','HR','MANAGER')")
public class MatrixController {
    private final MatrixService service;

    MatrixController(MatrixService service) { this.service = service; }

    @GetMapping
    public ResponseEntity<Object> matrix(@AuthenticationPrincipal Jwt jwt, @Valid @ModelAttribute Filter filter,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "0") @Min(0) @Max(16) int skillPage,
            @RequestParam(defaultValue = "false") boolean positionRows) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").body(
                service.matrix(jwt.getSubject(), jwt.getClaimAsString("role"), filter, page, size, skillPage, positionRows));
    }

    @GetMapping("/filter-options")
    public MatrixModels.Options options(@AuthenticationPrincipal Jwt jwt) {
        return service.options(jwt.getSubject(), jwt.getClaimAsString("role"));
    }

    @GetMapping("/export.csv")
    public ResponseEntity<String> export(@AuthenticationPrincipal Jwt jwt, @Valid @ModelAttribute Filter filter) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=skillpath-matrix.csv")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.export(jwt.getSubject(), jwt.getClaimAsString("role"), filter));
    }
}
