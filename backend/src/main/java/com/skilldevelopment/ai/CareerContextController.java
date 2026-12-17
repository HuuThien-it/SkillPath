package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionModels.Gap;
import com.skilldevelopment.position.PositionService;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Local, read-only context. The authenticated subject is the only employee selector. */
@RestController
@RequestMapping("/api/ai/career")
@PreAuthorize("hasRole('EMPLOYEE')")
public class CareerContextController {
    private final PositionService positions;

    public CareerContextController(PositionService positions) {
        this.positions = positions;
    }

    public record Context(long positionId, String positionName, List<Gap> skills,
                          long achieved, long outstanding, int coveragePercent) { }

    @GetMapping("/positions/{positionId}/context")
    public ResponseEntity<Context> context(@PathVariable long positionId, @AuthenticationPrincipal Jwt jwt) {
        if (positionId <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vị trí không hợp lệ");
        }
        var result = positions.analyze(positionId, jwt.getSubject());
        var context = new Context(result.position().id(), result.position().name(), List.copyOf(result.skills()),
                result.achieved(), result.outstanding(), result.coveragePercent());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(context);
    }
}
