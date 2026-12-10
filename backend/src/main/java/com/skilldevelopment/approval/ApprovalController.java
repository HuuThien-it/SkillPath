package com.skilldevelopment.approval;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.skilldevelopment.auth.*;
import com.skilldevelopment.profile.*;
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

    public ApprovalController(UserAccountRepository users, EmployeeManagerAssignmentRepository assignments,
                              SkillUpdateRequestRepository requests, SkillRequestReviewRepository reviews,
                              EmployeeSkillRepository confirmed) {
        this.users = users;
        this.assignments = assignments;
        this.requests = requests;
        this.reviews = reviews;
        this.confirmed = confirmed;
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
        Map<Long, SkillRequestReview> byRequest = reviews.findByRequest_IdInAndStage(ids, ReviewStage.MANAGER).stream()
                .collect(Collectors.toMap(review -> review.getRequest().getId(), Function.identity()));
        return pending.stream().map(request -> ApprovalDto.from(request, byRequest.get(request.getId()))).toList();
    }

    @PostMapping("/{requestId}/manager-review")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    @PreAuthorize("hasRole('MANAGER')")
    public ApprovalDto reviewManager(@PathVariable Long requestId, @Valid @RequestBody ManagerReviewRequest body,
                                      @AuthenticationPrincipal Jwt jwt) {
        UserAccount manager = currentUser(jwt);
        if (manager.getRole() != UserRole.MANAGER) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        SkillUpdateRequest request = findLocked(requestId);
        if (assignments.findLockedByEmployeeId(request.getEmployee().getId())
                .filter(assignment -> assignment.getManager().getId().equals(manager.getId())).isEmpty()
                || assignments.countInScope(manager.getId(), request.getEmployee().getId()) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đề xuất được phân công");
        }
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
        return ApprovalDto.from(request, review);
    }

    @PostMapping("/{requestId}/hr-review")
    @Transactional
    @PreAuthorize("hasRole('HR')")
    public ApprovalDto reviewHr(@PathVariable Long requestId, @Valid @RequestBody HrReviewRequest body,
                                 @AuthenticationPrincipal Jwt jwt) {
        UserAccount hr = currentUser(jwt);
        if (hr.getRole() != UserRole.HR) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        SkillUpdateRequest request = findLocked(requestId);
        if (request.getStatus() != SkillRequestStatus.APPROVED_MANAGER) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Yêu cầu chưa được Manager duyệt hoặc đã xử lý");
        }
        SkillRequestReview managerReview = reviews.findByRequest_IdAndStage(requestId, ReviewStage.MANAGER)
                .filter(review -> review.getDecision() == ReviewDecision.APPROVED)
                .filter(review -> review.getEvaluatedLevel() != null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Thiếu đánh giá hợp lệ từ Manager"));
        String comment = normalize(body.comment());
        if (!body.confirm() && comment == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần ghi lý do từ chối");
        }
        reviews.saveAndFlush(new SkillRequestReview(request, hr, ReviewStage.HR,
                body.confirm() ? ReviewDecision.CONFIRMED : ReviewDecision.REJECTED, null, comment));

        if (body.confirm()) {
            EmployeeSkill current = confirmed.findByEmployeeAndSkill(request.getEmployee(), request.getSkill())
                    .orElseGet(() -> new EmployeeSkill(request.getEmployee(), request.getSkill(),
                            managerReview.getEvaluatedLevel()));
            current.confirm(managerReview.getEvaluatedLevel());
            confirmed.saveAndFlush(current);
        }
        request.setStatus(body.confirm() ? SkillRequestStatus.CONFIRMED_HR : SkillRequestStatus.REJECTED);
        requests.saveAndFlush(request);
        return ApprovalDto.from(request, managerReview);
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
