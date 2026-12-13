package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/staffing")
public class StaffingController {
    private static final String HR = "hasRole('HR')";
    private static final String TEAM = "hasAnyRole('HR','MANAGER')";
    private static final String EMPLOYEE = "hasRole('EMPLOYEE')";

    private final StaffingService staffing;
    private final ProjectService projects;

    StaffingController(StaffingService staffing, ProjectService projects) {
        this.staffing = staffing;
        this.projects = projects;
    }

    @GetMapping("/catalog")
    @PreAuthorize(HR)
    public Catalog catalog(@AuthenticationPrincipal Jwt token) { return projects.catalog(token); }

    @GetMapping("/roles/{role}/candidates")
    @PreAuthorize(TEAM)
    public Page<Candidate> candidates(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                                      @RequestParam(defaultValue = "") @Size(max = 150) String name,
                                      @RequestParam(defaultValue = "false") boolean shortlisted,
                                      @RequestParam(defaultValue = "false") boolean proposed,
                                      @Valid @ModelAttribute Paging paging) {
        return staffing.candidates(token, role, name, shortlisted, proposed, paging);
    }

    @GetMapping("/roles/{role}/matching")
    @PreAuthorize(TEAM)
    public Page<Candidate> advancedCandidates(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                                               @RequestParam(defaultValue = "") @Size(max = 150) String name,
                                               @RequestParam(defaultValue = "false") boolean shortlisted,
                                               @RequestParam(defaultValue = "false") boolean proposed,
                                               @Valid @ModelAttribute MatchingWindow window,
                                               @Valid @ModelAttribute Paging paging) {
        return staffing.advancedCandidates(token, role, name, shortlisted, proposed, window, paging);
    }

    @PostMapping("/roles/{role}/matching/compare")
    @PreAuthorize(TEAM)
    public java.util.List<Candidate> compare(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                                             @Valid @RequestBody MatchComparison input) {
        return staffing.compare(token, role, input);
    }

    @GetMapping("/roles/{role}/my-advanced-match")
    @PreAuthorize(EMPLOYEE)
    public PersonalMatch advancedSelf(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                                      @Valid @ModelAttribute MatchingWindow window) {
        return staffing.advancedSelf(token, role, window);
    }

    @GetMapping("/roles/{role}/my-match")
    @PreAuthorize(EMPLOYEE)
    public Match selfMatch(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role) {
        return staffing.selfMatch(token, role);
    }

    @PutMapping("/roles/{role}/shortlist/{employee}")
    @PreAuthorize(HR)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void shortlist(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                          @PathVariable @Positive long employee) {
        staffing.shortlist(token, role, employee, true);
    }

    @DeleteMapping("/roles/{role}/shortlist/{employee}")
    @PreAuthorize(HR)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                       @PathVariable @Positive long employee) {
        staffing.shortlist(token, role, employee, false);
    }

    @PutMapping("/roles/{role}/proposals/{employee}")
    @PreAuthorize("hasRole('MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void propose(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                        @PathVariable @Positive long employee) {
        staffing.propose(token, role, employee);
    }

    @GetMapping("/proposals")
    @PreAuthorize(HR)
    public Page<ProposalDetails> proposals(@AuthenticationPrincipal Jwt token,
                                           @RequestParam(defaultValue = "") @Size(max = 150) String search,
                                           @RequestParam(required = false) ProposalStatus status,
                                           @RequestParam(required = false) @Positive Long proposalId,
                                           @Valid @ModelAttribute Paging paging) {
        return staffing.proposals(token, search, status, proposalId, paging);
    }

    @GetMapping("/my-proposals")
    @PreAuthorize("hasRole('MANAGER')")
    public Page<ProposalDetails> myProposals(@AuthenticationPrincipal Jwt token,
                                             @RequestParam(defaultValue = "") @Size(max = 150) String search,
                                             @RequestParam(required = false) ProposalStatus status,
                                           @RequestParam(required = false) @Positive Long proposalId,
                                             @Valid @ModelAttribute Paging paging) {
        return staffing.proposals(token, search, status, proposalId, paging);
    }

    @GetMapping("/proposals/{id}/history")
    @PreAuthorize(TEAM)
    public java.util.List<ProposalEvent> proposalHistory(@AuthenticationPrincipal Jwt token,
                                                         @PathVariable @Positive long id) {
        return staffing.proposalHistory(token, id);
    }

    @PutMapping("/proposals/{id}/decision")
    @PreAuthorize(HR)
    public Proposal decideProposal(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                    @Valid @RequestBody ProposalDecision input) {
        return staffing.decideProposal(token, id, input);
    }

    @PostMapping("/proposals/{id}/assignment")
    @PreAuthorize(HR)
    @ResponseStatus(HttpStatus.CREATED)
    public Assignment assignProposal(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                      @Valid @RequestBody ProposalAssignment input) {
        return staffing.assignProposal(token, id, input);
    }

    @PostMapping("/roles/{role}/assignments/{employee}")
    @PreAuthorize(HR)
    @ResponseStatus(HttpStatus.CREATED)
    public Assignment assign(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long role,
                             @PathVariable @Positive long employee, @Valid @RequestBody AssignmentInput input) {
        return staffing.assign(token, role, employee, input);
    }

    @PutMapping("/assignments/{id}")
    @PreAuthorize(HR)
    public Assignment editAssignment(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                     @Valid @RequestBody AssignmentInput input) {
        return staffing.update(token, id, input);
    }

    @PutMapping("/assignments/{id}/status")
    @PreAuthorize(HR)
    public Assignment finishAssignment(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                       @Valid @RequestBody AssignmentDecision input) {
        return staffing.finish(token, id, input);
    }

    @GetMapping("/projects/{id}/assignments")
    @PreAuthorize(TEAM)
    public Page<Assignment> projectAssignments(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                               @Valid @ModelAttribute Paging paging) {
        return staffing.assignments(token, id, paging);
    }

    @GetMapping("/assignments")
    @PreAuthorize(TEAM)
    public Page<Assignment> teamAssignments(@AuthenticationPrincipal Jwt token, @Valid @ModelAttribute Paging paging,
                                            @Valid @ModelAttribute AssignmentFilters filters) {
        return staffing.assignments(token, null, paging, filters);
    }

    @GetMapping("/assignments/filter-options")
    @PreAuthorize(TEAM)
    public AssignmentFilterOptions assignmentFilterOptions(@AuthenticationPrincipal Jwt token) {
        return staffing.assignmentFilterOptions(token);
    }

    @GetMapping("/me")
    @PreAuthorize(EMPLOYEE)
    public Page<Assignment> myAssignments(@AuthenticationPrincipal Jwt token, @Valid @ModelAttribute Paging paging,
                                          @Valid @ModelAttribute AssignmentFilters filters) {
        return staffing.assignments(token, null, paging, filters);
    }

    @GetMapping("/projects/{id}/history")
    @PreAuthorize(HR)
    public Page<AssignmentEvent> history(@AuthenticationPrincipal Jwt token, @PathVariable @Positive long id,
                                         @Valid @ModelAttribute Paging paging) {
        return staffing.history(token, id, paging);
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('ADMIN','HR')")
    public Dashboard dashboard(@AuthenticationPrincipal Jwt token) { return staffing.dashboard(token); }
}

@RestControllerAdvice(assignableTypes = {StaffingController.class, ProjectController.class})
class StaffingConcurrencyAdvice {
    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public org.springframework.http.ProblemDetail status(org.springframework.web.server.ResponseStatusException exception) {
        return exception.getBody();
    }
    @ExceptionHandler(PessimisticLockingFailureException.class)
    public org.springframework.http.ProblemDetail concurrentUpdate() {
        return org.springframework.http.ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT, "Có cập nhật đồng thời. Hãy tải lại dữ liệu và thử lại.");
    }
}
