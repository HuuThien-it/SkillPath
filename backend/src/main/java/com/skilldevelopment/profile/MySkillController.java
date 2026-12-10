package com.skilldevelopment.profile;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.skilldevelopment.approval.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.skilldevelopment.auth.UserAccount;
import com.skilldevelopment.auth.UserAccountRepository;
import com.skilldevelopment.profile.MySkillModels.*;
import com.skilldevelopment.skill.Skill;
import com.skilldevelopment.skill.SkillRepository;

@RestController
@RequestMapping("/api/my")
@PreAuthorize("hasRole('EMPLOYEE')")
public class MySkillController {
    private final UserAccountRepository users;
    private final SkillRepository skills;
    private final EmployeeSkillRepository confirmed;
    private final SkillUpdateRequestRepository requests;
    private final SkillRequestReviewRepository reviews;

    public MySkillController(UserAccountRepository users, SkillRepository skills,
                             EmployeeSkillRepository confirmed, SkillUpdateRequestRepository requests,
                             SkillRequestReviewRepository reviews) {
        this.users = users;
        this.skills = skills;
        this.confirmed = confirmed;
        this.requests = requests;
        this.reviews = reviews;
    }

    // Only the authenticated user's own data is returned; never accept an employeeId from the client.
    @GetMapping("/skills")
    @Transactional(readOnly = true)
    public List<ConfirmedSkillDto> myConfirmedSkills(@AuthenticationPrincipal Jwt jwt) {
        return confirmed.findByEmployeeOrderBySkill_NameAsc(currentUser(jwt)).stream()
                .map(ConfirmedSkillDto::from).toList();
    }

    @GetMapping("/skill-requests")
    @Transactional(readOnly = true)
    public List<SkillRequestDto> myRequests(@AuthenticationPrincipal Jwt jwt) {
        List<SkillUpdateRequest> owned = requests.findByEmployeeOrderBySubmittedAtDesc(currentUser(jwt));
        if (owned.isEmpty()) return List.of();
        Map<Long, Map<ReviewStage, SkillRequestReview>> history = reviews.findByRequest_IdIn(
                owned.stream().map(SkillUpdateRequest::getId).toList()).stream()
                .collect(Collectors.groupingBy(r -> r.getRequest().getId(),
                        Collectors.toMap(SkillRequestReview::getStage, Function.identity())));
        return owned.stream().map(request -> {
            Map<ReviewStage, SkillRequestReview> stages = history.getOrDefault(request.getId(), Map.of());
            return SkillRequestDto.from(request, stages.get(ReviewStage.MANAGER), stages.get(ReviewStage.HR));
        }).toList();
    }

    @PostMapping("/skill-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public SkillRequestDto submit(@AuthenticationPrincipal Jwt jwt,
                                  @Valid @RequestBody CreateSkillRequest request) {
        // Serialize submissions for this employee before checking for an open request.
        UserAccount user = users.findOneByUsernameIgnoreCase(jwt.getSubject())
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không còn hoạt động"));
        Skill skill = skills.findById(request.skillId())
                .filter(Skill::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỹ năng không hợp lệ hoặc đã ngừng hoạt động"));
        if (requests.existsByEmployeeAndSkillAndStatusIn(user, skill,
                List.of(SkillRequestStatus.PENDING_MANAGER, SkillRequestStatus.APPROVED_MANAGER))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Kỹ năng này có yêu cầu đang trong quy trình phê duyệt");
        }
        String experience = normalize(request.experience());
        String evidenceUrl = normalize(request.evidenceUrl());
        // Link evidence only in this phase: file-upload validation will be added separately.
        if (evidenceUrl != null && !(evidenceUrl.startsWith("https://") || evidenceUrl.startsWith("http://"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Liên kết minh chứng phải bắt đầu bằng http:// hoặc https://");
        }
        return SkillRequestDto.from(requests.saveAndFlush(new SkillUpdateRequest(
                user, skill, request.selfLevel(), experience, evidenceUrl)), null, null);
    }

    private UserAccount currentUser(Jwt jwt) {
        return users.findByUsernameIgnoreCase(jwt.getSubject())
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không còn hoạt động"));
    }

    private static String normalize(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
