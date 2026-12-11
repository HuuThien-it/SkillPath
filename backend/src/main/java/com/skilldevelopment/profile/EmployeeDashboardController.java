package com.skilldevelopment.profile;

import com.skilldevelopment.people.EmployeeDirectory;
import com.skilldevelopment.people.EmployeeDirectory.Employee;
import com.skilldevelopment.people.EmployeeProjects;
import com.skilldevelopment.position.PositionModels.Analysis;
import com.skilldevelopment.position.PositionService;
import com.skilldevelopment.position.RoadmapService;
import com.skilldevelopment.position.RoadmapService.Target;
import com.skilldevelopment.profile.MySkillModels.ConfirmedSkillDto;
import com.skilldevelopment.profile.MySkillModels.SkillRequestDto;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("hasRole('EMPLOYEE')")
public class EmployeeDashboardController {
    public record Development(Target target, int progress, Analysis gap) { }
    public record Dashboard(Employee employee, List<ConfirmedSkillDto> skills, long pendingManager,
                            long pendingHr, long evidenceRequested, List<SkillRequestDto> rejected, long evidenceCount,
                            Analysis currentGap, List<Development> development) { }

    private final JdbcTemplate jdbc;
    private final MySkillController skills;
    private final EmployeeDirectory directory;
    private final EmployeeProjects projects;
    private final PositionService positions;
    private final RoadmapService roadmaps;

    public EmployeeDashboardController(JdbcTemplate jdbc, MySkillController skills, EmployeeDirectory directory,
                                       EmployeeProjects projects, PositionService positions, RoadmapService roadmaps) {
        this.jdbc = jdbc;
        this.skills = skills;
        this.directory = directory;
        this.projects = projects;
        this.positions = positions;
        this.roadmaps = roadmaps;
    }

    @GetMapping("/api/my/employment")
    @Transactional(readOnly = true)
    public Employee employment(@AuthenticationPrincipal Jwt jwt) {
        return directory.self(projects.employeeId(jwt.getSubject()), jwt.getSubject());
    }

    @GetMapping("/api/my/dashboard")
    @Transactional(readOnly = true)
    public Dashboard dashboard(@AuthenticationPrincipal Jwt jwt) {
        Employee employee = employment(jwt);
        String username = jwt.getSubject();
        List<SkillRequestDto> requests = skills.myRequests(jwt);
        long pendingManager = requests.stream().filter(r -> r.status() == SkillRequestStatus.PENDING_MANAGER).count();
        long pendingHr = requests.stream().filter(r -> r.status() == SkillRequestStatus.APPROVED_MANAGER).count();
        long evidenceRequested = requests.stream().filter(r -> r.status() == SkillRequestStatus.EVIDENCE_MANAGER
                || r.status() == SkillRequestStatus.EVIDENCE_HR).count();
        List<SkillRequestDto> rejected = requests.stream().filter(r -> r.status() == SkillRequestStatus.REJECTED).toList();
        Long evidenceCount = jdbc.queryForObject("SELECT COUNT(*) FROM skill_evidence WHERE employee_id=?",
                Long.class, employee.id());
        Analysis currentGap = employee.positionId() == null ? null
                : positions.analyzeForHr(employee.positionId(), employee.id()).orElse(null);
        var development = roadmaps.list(username).stream().map(target ->
                new Development(target, roadmaps.get(target.id(), username, "EMPLOYEE").progress(),
                        positions.analyzeForHr(target.positionId(), employee.id()).orElse(null))).toList();
        return new Dashboard(employee, skills.myConfirmedSkills(jwt), pendingManager, pendingHr, evidenceRequested, rejected,
                evidenceCount, currentGap, development);
    }
}
