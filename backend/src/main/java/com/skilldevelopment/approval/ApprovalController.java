package com.skilldevelopment.approval;

import com.skilldevelopment.people.PersonSearch;
import java.util.Comparator;
import java.util.List;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.util.Map;
import java.util.function.Function;
import org.springframework.jdbc.core.simple.JdbcClient;
import java.util.stream.Collectors;
import com.skilldevelopment.auth.*;
import com.skilldevelopment.profile.*;
import com.skilldevelopment.notification.NotificationOutbox;
import static com.skilldevelopment.notification.NotificationOutbox.Kind.*;
import com.skilldevelopment.approval.ApprovalModels.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/approvals")
@PreAuthorize("hasAnyRole('MANAGER','HR')")
public class ApprovalController {
    private final UserAccountRepository users;
    private final EmployeeManagerAssignmentRepository assignments;
    private final SkillUpdateRequestRepository requests;
    private final SkillRequestReviewRepository reviews;
    private final EmployeeSkillRepository confirmed;
    private final NotificationOutbox notifications;
    private final JdbcClient db;

    public ApprovalController(UserAccountRepository users, EmployeeManagerAssignmentRepository assignments,
                              SkillUpdateRequestRepository requests, SkillRequestReviewRepository reviews,
                              EmployeeSkillRepository confirmed, NotificationOutbox notifications, JdbcClient db) {
        this.users = users;
        this.assignments = assignments;
        this.requests = requests;
        this.reviews = reviews;
        this.confirmed = confirmed;
        this.notifications = notifications;
        this.db = db;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ApprovalDto> pending(@AuthenticationPrincipal Jwt jwt) {
        UserAccount reviewer = currentUser(jwt);
        List<SkillUpdateRequest> pending;
        if (reviewer.getRole() == UserRole.MANAGER) {
            List<Long> employeeIds = assignments.findScopedEmployeeIds(reviewer.getId());
            if (employeeIds.isEmpty()) return List.of();
            pending = requests.findByStatusAndEmployee_IdInOrderBySubmittedAtAsc(
                    SkillRequestStatus.PENDING_MANAGER, employeeIds);
        } else if (reviewer.getRole() == UserRole.HR) {
            pending = requests.findByStatusOrderBySubmittedAtAsc(SkillRequestStatus.APPROVED_MANAGER);
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản không có quyền xét duyệt");
        }
        if (pending.isEmpty()) return List.of();
        List<Long> ids = pending.stream().map(SkillUpdateRequest::getId).toList();
        Map<Long, SkillRequestReview> byRequest = reviews.findByRequest_IdInAndStageAndDecision(ids, ReviewStage.MANAGER, ReviewDecision.APPROVED).stream()
                .collect(Collectors.toMap(review -> review.getRequest().getId(), Function.identity()));
        return pending.stream().map(request -> ApprovalDto.from(request, byRequest.get(request.getId()))).toList();
    }

    @GetMapping("/hr")
    @PreAuthorize("hasRole('HR')")
    @Transactional(readOnly = true)
    public HrPage hrQueue(@RequestParam(required = false) SkillRequestStatus status,
                          @RequestParam(required = false) @PositiveOrZero Long departmentId,
                          @RequestParam(required = false) @Positive Long skillId,
                          @RequestParam(defaultValue = "") @Size(max = 120) String employee,
                          @RequestParam(required = false) @Positive Long requestId,
                          @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
                          @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        Sort sort = status == SkillRequestStatus.APPROVED_MANAGER
                ? Sort.by("submittedAt", "id") : Sort.by(Sort.Direction.DESC, "submittedAt", "id");
        var results = requests.findForHr(status, departmentId, skillId, PersonSearch.pattern(employee), requestId, PageRequest.of(page, size, sort));
        return queuePage(results);
    }

    @GetMapping("/manager")
    @PreAuthorize("hasRole('MANAGER')")
    @Transactional(readOnly = true)
    public HrPage managerQueue(@AuthenticationPrincipal Jwt jwt,
                               @RequestParam(required = false) SkillRequestStatus status,
                               @RequestParam(required = false) @Positive Long skillId,
                               @RequestParam(defaultValue = "") @Size(max = 120) String employee,
                          @RequestParam(required = false) @Positive Long requestId,
                               @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
                               @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        var ids = assignments.findScopedEmployeeIds(currentUser(jwt).getId());
        if (ids.isEmpty()) return new HrPage(List.of(), 0);
        var sort = status == SkillRequestStatus.PENDING_MANAGER
                ? Sort.by("submittedAt", "id") : Sort.by(Sort.Direction.DESC, "submittedAt", "id");
        return queuePage(requests.findForManager(ids, status, skillId, PersonSearch.pattern(employee), requestId,
                PageRequest.of(page, size, sort)));
    }

    private HrPage queuePage(org.springframework.data.domain.Page<SkillUpdateRequest> results) {
        if (results.isEmpty()) return new HrPage(List.of(), results.getTotalElements());
        var history = reviews.findByRequest_IdIn(results.stream().map(SkillUpdateRequest::getId).toList()).stream()
                .sorted(Comparator.comparing(SkillRequestReview::getReviewedAt)
                        .thenComparing(SkillRequestReview::getId))
                .collect(Collectors.groupingBy(review -> review.getRequest().getId()));
        return new HrPage(results.stream().map(request -> {
            var entries = history.getOrDefault(request.getId(), List.of());
            var manager = entries.stream().filter(review -> review.getStage() == ReviewStage.MANAGER
                            && review.getDecision() != ReviewDecision.RESUBMITTED)
                    .reduce((prior, latest) -> latest).orElse(null);
            return new HrQueueItem(ApprovalDto.from(request, manager), request.getEmployee().getDepartmentId(),
                    entries.stream().map(ReviewEntry::from).toList());
        }).toList(), results.getTotalElements());
    }

    @GetMapping("/hr/skills")
    @PreAuthorize("hasRole('HR')")
    @Transactional(readOnly = true)
    public List<SkillOption> hrSkills() {
        return requests.findProposedSkills().stream().map(skill -> new SkillOption(skill.getId(), skill.getName())).toList();
    }

    @PostMapping("/{requestId}/manager-review")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    @PreAuthorize("hasRole('MANAGER')")
    public ApprovalDto reviewManager(@PathVariable Long requestId, @Valid @RequestBody ManagerReviewRequest body,
                                      @AuthenticationPrincipal Jwt jwt) {
        UserAccount manager = currentUser(jwt);
        if (manager.getRole() != UserRole.MANAGER) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        SkillUpdateRequest request = findLocked(requestId);
        long employeeId = request.getEmployee().getId();
        verifyManagerScope(manager, employeeId);
        if (request.getStatus() != SkillRequestStatus.PENDING_MANAGER) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đề xuất đã được xử lý");
        }
        String comment = normalize(body.comment());
        if (body.approve() && body.evaluatedLevel() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần nhập mức đánh giá từ 1 đến 5");
        }
        if (!body.approve() && comment == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần ghi lý do từ chối");
        }
        Integer evaluated = body.approve() ? body.evaluatedLevel() : null;
        SkillRequestReview review = new SkillRequestReview(request, manager, ReviewStage.MANAGER,
                body.approve() ? ReviewDecision.APPROVED : ReviewDecision.REJECTED, evaluated, comment);
        reviews.saveAndFlush(review);
        request.setStatus(body.approve() ? SkillRequestStatus.APPROVED_MANAGER : SkillRequestStatus.REJECTED);
        requests.saveAndFlush(request);
        notifications.enqueue(body.approve() ? MANAGER_APPROVED : REJECTED, "manager-" + requestId, employeeId, requestId);
        if (body.approve()) {
            notifications.workflow(MANAGER_REVIEWED, review.getId().toString(), employeeId, requestId, employeeId);
        }
        return ApprovalDto.from(request, review);
    }

    @PostMapping("/{requestId}/hr-review")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    @PreAuthorize("hasRole('HR')")
    public ApprovalDto reviewHr(@PathVariable Long requestId, @Valid @RequestBody HrReviewRequest body,
                                 @AuthenticationPrincipal Jwt jwt) {
        UserAccount hr = currentUser(jwt);
        if (hr.getRole() != UserRole.HR) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        SkillUpdateRequest request = findLocked(requestId);
        if (request.getStatus() != SkillRequestStatus.APPROVED_MANAGER) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Yêu cầu chưa được Manager duyệt hoặc đã xử lý");
        }
        SkillRequestReview managerReview = reviews.findFirstByRequest_IdAndStageAndDecisionOrderByIdDesc(requestId, ReviewStage.MANAGER, ReviewDecision.APPROVED)
                .filter(review -> review.getEvaluatedLevel() != null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Thiếu đánh giá hợp lệ từ Manager"));
        String comment = normalize(body.comment());
        if (comment == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần ghi lý do xác nhận hoặc từ chối");
        }
        if (body.confirm()) {
            // Staffing takes the same account locks before reading the official skill snapshot.
            java.util.stream.LongStream.of(hr.getId(), request.getEmployee().getId()).distinct().sorted()
                    .forEach(users::findLockedById);
        }
        if (body.confirm() && request.getTrainingEnrollmentId() != null) {
            boolean eligible = db.sql("""
                SELECT EXISTS (SELECT 1 FROM user_accounts e JOIN skills s ON s.id=:skill
                   JOIN training_enrollments t ON t.id=:training AND t.employee_id=e.id AND t.skill_id=s.id
                   JOIN user_accounts h ON h.id=:hr AND h.active AND h.role='HR'
                   WHERE e.id=:employee AND e.active AND e.role='EMPLOYEE' AND s.active AND t.status='COMPLETED')
                """).param("skill",request.getSkill().getId()).param("training",request.getTrainingEnrollmentId())
                .param("hr",hr.getId()).param("employee",request.getEmployee().getId()).query(Boolean.class).single();
            if (!eligible) throw new ResponseStatusException(HttpStatus.CONFLICT,"Nhân viên, kỹ năng hoặc lượt học không còn hợp lệ");
        }
        reviews.saveAndFlush(new SkillRequestReview(request, hr, ReviewStage.HR,
                body.confirm() ? ReviewDecision.CONFIRMED : ReviewDecision.REJECTED, null, comment));

        if (body.confirm()) {
            EmployeeSkill current = confirmed.findByEmployeeAndSkill(request.getEmployee(), request.getSkill())
                    .orElseGet(() -> new EmployeeSkill(request.getEmployee(), request.getSkill(),
                            managerReview.getEvaluatedLevel()));
            int evaluated = managerReview.getEvaluatedLevel();
            if (request.getTrainingEnrollmentId() == null || evaluated > current.getLevel()) current.confirm(evaluated);
            confirmed.saveAndFlush(current);
            notifications.queuePositionMatches(null, request.getEmployee().getId());
        }
        request.setStatus(body.confirm() ? SkillRequestStatus.CONFIRMED_HR : SkillRequestStatus.REJECTED);
        requests.saveAndFlush(request);
        notifications.enqueue(body.confirm() ? CONFIRMED : REJECTED, "hr-" + requestId, request.getEmployee().getId(), requestId);
        return ApprovalDto.from(request, managerReview);
    }

    @PostMapping("/{requestId}/request-evidence")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void requestEvidence(@PathVariable Long requestId, @Valid @RequestBody EvidenceReturnRequest body,
                                @AuthenticationPrincipal Jwt jwt) {
        UserAccount reviewer = currentUser(jwt);
        SkillUpdateRequest request = findLocked(requestId);
        long employeeId = request.getEmployee().getId();
        boolean manager = reviewer.getRole() == UserRole.MANAGER;
        if (manager) verifyManagerScope(reviewer, employeeId);
        else if (reviewer.getRole() != UserRole.HR) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        var expected = manager ? SkillRequestStatus.PENDING_MANAGER : SkillRequestStatus.APPROVED_MANAGER;
        if (request.getStatus() != expected) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Đề xuất chưa đến bước xét duyệt này hoặc đã xử lý");
        }
        long count = db.sql("SELECT COUNT(*) FROM skill_evidence WHERE request_id=:id")
                .param("id", requestId).query(Long.class).single();
        var review = reviews.saveAndFlush(new SkillRequestReview(request, reviewer,
                manager ? ReviewStage.MANAGER : ReviewStage.HR, ReviewDecision.EVIDENCE_REQUESTED, null, body.comment().strip()));
        request.returnForEvidence(manager ? SkillRequestStatus.EVIDENCE_MANAGER : SkillRequestStatus.EVIDENCE_HR, count);
        notifications.enqueue(EVIDENCE_REQUESTED, review.getId().toString(), employeeId, requestId);
    }

    private void verifyManagerScope(UserAccount manager, long employeeId) {
        // Match the account lock order used by Admin before checking the effective assignment.
        java.util.stream.LongStream.of(manager.getId(), employeeId).distinct().sorted()
                .forEach(users::findLockedById);
        if (assignments.findLockedByEmployeeId(employeeId)
                .filter(assignment -> assignment.getManager().getId().equals(manager.getId())).isEmpty()
                || assignments.countInScope(manager.getId(), employeeId) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đề xuất được phân công");
        }
    }

    private UserAccount currentUser(Jwt jwt) {
        return users.findByUsernameIgnoreCase(jwt.getSubject())
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không hợp lệ"));
    }

    private SkillUpdateRequest findLocked(Long id) {
        return requests.lockById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đề xuất"));
    }

    private static String normalize(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
