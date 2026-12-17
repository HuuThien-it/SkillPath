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
public class CareerCoachController {
    private final PositionService positions;
    private final JdbcClient db;
    public CareerCoachController(PositionService positions, JdbcClient db) { this.positions=positions; this.db=db; }

    @GetMapping("/positions/{positionId}/coach")
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public ResponseEntity<CareerCoach.Snapshot> coach(@PathVariable long positionId,@AuthenticationPrincipal Jwt jwt) {
        if(positionId<=0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Vị trí không hợp lệ");
        var analysis=positions.analyze(positionId,jwt.getSubject());
        try {
            var plan=CareerLearningPlan.create(analysis);
            var courses=CareerCourseCatalog.recommend(db,plan,jwt.getSubject());
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(CareerCoach.assemble(analysis,plan,courses));
        } catch(IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Dữ liệu năng lực chưa nhất quán");
        }
    }
}
