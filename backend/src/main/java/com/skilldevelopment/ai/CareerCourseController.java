package com.skilldevelopment.ai;

import com.skilldevelopment.position.PositionService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/ai/career")
@PreAuthorize("hasRole('EMPLOYEE')")
public class CareerCourseController {
    private final PositionService positions;
    private final JdbcClient db;
    public CareerCourseController(PositionService positions, JdbcClient db) {
        this.positions = positions;
        this.db = db;
    }

    @GetMapping("/positions/{positionId}/courses")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ResponseEntity<CareerCourseRecommendations.Recommendations> courses(@PathVariable long positionId,
            @AuthenticationPrincipal Jwt jwt) {
        if (positionId <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vị trí không hợp lệ");
        var analysis = positions.analyze(positionId, jwt.getSubject());
        CareerLearningPlan.Plan plan;
        try { plan = CareerLearningPlan.create(analysis); }
        catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Dữ liệu năng lực chưa nhất quán");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(CareerCourseCatalog.recommend(db,plan,jwt.getSubject()));
    }
}
