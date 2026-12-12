package com.skilldevelopment.profile;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.skilldevelopment.approval.*;
import com.skilldevelopment.notification.NotificationOutbox;
import static com.skilldevelopment.notification.NotificationOutbox.Kind.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Isolation;
import java.util.Comparator;
import com.skilldevelopment.approval.ApprovalModels.ReviewEntry;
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
    private final NotificationOutbox notifications;
    private final JdbcClient db;

    public MySkillController(UserAccountRepository users, SkillRepository skills,
                             EmployeeSkillRepository confirmed, SkillUpdateRequestRepository requests,
                             SkillRequestReviewRepository reviews, NotificationOutbox notifications, JdbcClient db) {
        this.users = users;
        this.skills = skills;
        this.confirmed = confirmed;
        this.requests = requests;
        this.reviews = reviews;
        this.notifications = notifications;
        this.db = db;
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
        var history = reviews.findByRequest_IdIn(owned.stream().map(SkillUpdateRequest::getId).toList()).stream()
                .sorted(Comparator.comparing(SkillRequestReview::getId))
                .collect(Collectors.groupingBy(r -> r.getRequest().getId()));
        return owned.stream().map(request -> {
            var entries = history.getOrDefault(request.getId(), List.of());
            Map<ReviewStage, SkillRequestReview> stages = entries.stream()
                    .filter(review -> review.getDecision() != ReviewDecision.RESUBMITTED)
                    .collect(Collectors.toMap(SkillRequestReview::getStage, Function.identity(), (prior, latest) -> latest));
            return SkillRequestDto.from(request, stages.get(ReviewStage.MANAGER), stages.get(ReviewStage.HR),
                    entries.stream().map(ReviewEntry::from).toList());
        }).toList();
    }

    public record ReviewReadiness(boolean managerAssigned) {}

    @GetMapping("/skill-review-readiness")
    @Transactional(readOnly = true)
    public ReviewReadiness reviewReadiness(@AuthenticationPrincipal Jwt jwt) {
        long employeeId = currentUser(jwt).getId();
        boolean assigned = db.sql("SELECT EXISTS (SELECT 1 FROM manager_employee_scope WHERE employee_id=:id)")
                .param("id", employeeId).query(Boolean.class).single();
        return new ReviewReadiness(assigned);
    }

    @PostMapping("/skill-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional(isolation = Isolation.READ_COMMITTED)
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
                List.of(SkillRequestStatus.PENDING_MANAGER, SkillRequestStatus.APPROVED_MANAGER,
                        SkillRequestStatus.EVIDENCE_MANAGER, SkillRequestStatus.EVIDENCE_HR))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Kỹ năng này có yêu cầu đang trong quy trình phê duyệt");
        }
        String experience = normalize(request.experience());
        String evidenceUrl = normalize(request.evidenceUrl());
        // Link evidence only in this phase: file-upload validation will be added separately.
        if (evidenceUrl != null && !(evidenceUrl.startsWith("https://") || evidenceUrl.startsWith("http://"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Liên kết minh chứng phải bắt đầu bằng http:// hoặc https://");
        }
        var saved = requests.saveAndFlush(new SkillUpdateRequest(user, skill, request.selfLevel(), experience, evidenceUrl));
        notifications.enqueue(SUBMITTED, saved.getId().toString(), user.getId(), saved.getId());
        return SkillRequestDto.from(saved, null, null);
    }

    @PostMapping("/skill-requests/{id}/resubmit")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void resubmit(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        UserAccount employee = currentUser(jwt);
        SkillUpdateRequest request = requests.lockById(id)
                .filter(row -> row.getEmployee().getId().equals(employee.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        // Use the same request → account lock order as reviewer actions.
        users.findLockedById(employee.getId()).filter(UserAccount::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        boolean manager = request.getStatus() == SkillRequestStatus.EVIDENCE_MANAGER;
        if (!manager && request.getStatus() != SkillRequestStatus.EVIDENCE_HR) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đề xuất hiện không cần bổ sung minh chứng");
        }
        long count = db.sql("SELECT COUNT(*) FROM skill_evidence WHERE request_id=:id")
                .param("id", id).query(Long.class).single();
        if (count <= request.getEvidenceCountAtReturn()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cần đính kèm minh chứng mới trước khi gửi lại");
        }
        var review = reviews.saveAndFlush(new SkillRequestReview(request, employee,
                manager ? ReviewStage.MANAGER : ReviewStage.HR, ReviewDecision.RESUBMITTED, null, null));
        request.setStatus(manager ? SkillRequestStatus.PENDING_MANAGER : SkillRequestStatus.APPROVED_MANAGER);
        notifications.enqueue(manager ? RESUBMITTED_MANAGER : RESUBMITTED_HR, review.getId().toString(), employee.getId(), id);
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
