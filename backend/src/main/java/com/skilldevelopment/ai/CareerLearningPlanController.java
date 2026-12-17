package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionService;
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

@RestController
@RequestMapping("/api/ai/career")
@PreAuthorize("hasRole('EMPLOYEE')")
public class CareerLearningPlanController {
    private final PositionService positions;
    public CareerLearningPlanController(PositionService positions) { this.positions = positions; }

    @GetMapping("/positions/{positionId}/learning-plan")
    public ResponseEntity<CareerLearningPlan.Plan> learningPlan(@PathVariable long positionId,
                                                                 @AuthenticationPrincipal Jwt jwt) {
        if (positionId <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vị trí không hợp lệ");
        }
        var analysis = positions.analyze(positionId, jwt.getSubject());
        try {
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(CareerLearningPlan.create(analysis));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Dữ liệu năng lực chưa nhất quán");
        }
    }
}
