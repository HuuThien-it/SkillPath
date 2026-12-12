package com.skilldevelopment.staffing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class StaffingModels {
    private StaffingModels() {}

    public enum ProjectStatus {
        DRAFT, OPEN, IN_PROGRESS, COMPLETED, CANCELLED;

        boolean acceptsStaffing() { return this == OPEN || this == IN_PROGRESS; }
        boolean terminal() { return this == COMPLETED || this == CANCELLED; }
        boolean canTransitionTo(ProjectStatus target) {
            return (target == CANCELLED && !terminal()) || switch (this) {
                case DRAFT -> target == OPEN;
                case OPEN -> target == IN_PROGRESS;
                case IN_PROGRESS -> target == COMPLETED;
                default -> false;
            };
        }
    }

    public enum ProposalStatus { PENDING, UNDER_REVIEW, NOT_SELECTED, ASSIGNED, CLOSED }

    public record Proposal(long id, long projectId, String projectName, long roleId, String roleName, long employeeId,
                           String employeeName, String username, long managerId, String managerName,
                           LocalDateTime proposedAt, ProposalStatus status, String closureReason, long version,
                           Long assignmentId, boolean shortlisted, LocalDate startsOn, LocalDate endsOn) {}
    public record ProposalDetails(Proposal proposal, BigDecimal score, int peakAllocation) {}
    public record ProposalEvent(long id, ProposalStatus status, Long actorId, String reason, LocalDateTime recordedAt) {}
    public record ProposalDecision(@NotNull ProposalStatus status, @NotNull @PositiveOrZero Long version,
                                   @Size(max = 600) String reason) {}
    public record ProposalAssignment(@NotNull @PositiveOrZero Long proposalVersion,
                                     @NotNull @Valid AssignmentInput assignment) {}

    public enum AssignmentStatus { ACTIVE, COMPLETED, CANCELLED }
    public enum HistoryAction { ASSIGNED, UPDATED, COMPLETED, CANCELLED }
    public enum PortalRole { HR, MANAGER, EMPLOYEE, ADMIN }

    public record Actor(long id, PortalRole role) {}
    public record Page<T>(List<T> items, long total, int page, int size) {}
    public record Paging(@Min(0) @Max(10000) Integer page, @Min(1) @Max(50) Integer size) {
        int index() { return page == null ? 0 : page; }
        int limit() { return size == null ? 20 : size; }
        long offset() { return (long) index() * limit(); }
        <T> Page<T> of(List<T> items, long total) { return new Page<>(items, total, index(), limit()); }
    }
    public record ProjectInput(@NotBlank @Pattern(regexp = "[A-Za-z0-9][A-Za-z0-9_-]{0,31}") String code,
                               @NotBlank @Size(max = 150) String name, @Size(max = 1000) String description,
                               @NotNull LocalDate startsOn, @NotNull LocalDate endsOn, @Positive Long departmentId,
                               boolean published, @PositiveOrZero Long version) {}
    public record Transition(@NotNull ProjectStatus status, @NotNull @PositiveOrZero Long version,
                             @PastOrPresent LocalDate actualEnd, @Size(max = 600) String reason) {}
    public record Project(long id, String code, String name, String description, LocalDate startsOn,
                          LocalDate endsOn, Long departmentId, String department, boolean published,
                          ProjectStatus status, long version, long seats, long filled) {}
    public record RequirementInput(@Positive long skillId, @Min(1) @Max(5) int minimumLevel) {}
    public record Requirement(long skillId, String name, int minimumLevel) {}
    public record RoleInput(@NotBlank @Size(max = 120) String name, @Size(max = 1000) String description,
                            @Min(1) @Max(500) int seats, @NotNull LocalDate startsOn, @NotNull LocalDate endsOn,
                            boolean recruiting, @Positive Long templatePositionId,
                            @NotNull @Size(max = 200) List<@NotNull @Valid RequirementInput> requirements,
                            Boolean acknowledgeImpact, @PositiveOrZero Long version) {}
    public record Role(long id, long projectId, String name, String description, int seats, LocalDate startsOn,
                       LocalDate endsOn, boolean recruiting, Long templatePositionId, long version, long filled) {}
    public record RoleDetails(Role role, List<Requirement> requirements, int assignmentsBelowRequirements) {}
    public record ProjectDetails(Project project, List<RoleDetails> roles) {}
    public record SkillMatch(long skillId, String name, int minimumLevel, Integer officialLevel, boolean met) {}
    public record Match(int met, int required, int missing, int levelGap, BigDecimal score, List<SkillMatch> skills) {}
    public record CandidateRow(long employeeId, String name, String department, String position, boolean shortlisted,
                               boolean proposed, Long assignmentId, AssignmentStatus assignmentStatus) {}
    public record Candidate(CandidateRow employee, Match match, int peakAllocation, List<Experience> experience) {}
    public record Experience(long employeeId, String projectName, String roleName, LocalDate startedOn,
                             LocalDate endedOn, String source) {}
    public record AssignmentFilters(@Size(max = 150) String employee, @Positive Long assignmentId, @Positive Long projectId,
                                    @Positive Long departmentId, @Positive Long roleId, AssignmentStatus status,
                                    LocalDate from, LocalDate to, @Min(1) @Max(100) Integer minAllocation,
                                    @Min(1) @Max(100) Integer maxAllocation, LocalDate workloadOn,
                                    @Min(0) @Max(100) Integer minWorkload, @Min(0) @Max(100) Integer maxWorkload) {
        static final AssignmentFilters EMPTY = new AssignmentFilters(null, null, null, null, null, null, null, null,
                null, null, null, null, null);

        @AssertTrue(message = "Khoảng lọc không hợp lệ hoặc thiếu ngày tham chiếu mức phân bổ.")
        public boolean isRangeValid() {
            return (from == null || to == null || !from.isAfter(to))
                    && (minAllocation == null || maxAllocation == null || minAllocation <= maxAllocation)
                    && (minWorkload == null || maxWorkload == null || minWorkload <= maxWorkload)
                    && ((minWorkload == null && maxWorkload == null) || workloadOn != null);
        }
    }
    public record AssignmentFilterOptions(List<Option> projects, List<Option> departments,
                                          List<AssignmentRoleOption> roles) {}
    public record AssignmentRoleOption(long id, long projectId, String name) {}
    public record AssignmentInput(@NotNull LocalDate startsOn, @NotNull LocalDate endsOn,
                                  @Min(1) @Max(100) int allocation, @Size(max = 600) String reason,
                                  @PositiveOrZero Long version) {}
    public record AssignmentDecision(@NotNull AssignmentStatus status, @NotNull @PositiveOrZero Long version,
                                     @PastOrPresent LocalDate actualStart,
                                     @PastOrPresent LocalDate actualEnd, @Size(max = 600) String reason) {}
    public record Assignment(long id, long roleId, long employeeId, String employeeName, boolean employeeActive, long projectId,
                             String projectName, String roleName, LocalDate startsOn, LocalDate endsOn,
                             int allocation, AssignmentStatus status, LocalDate actualStart, LocalDate actualEnd,
                             long assignedBy, LocalDateTime assignedAt, long version) {}
    public record AssignmentEvent(long id, long assignmentId, long actorId, LocalDateTime recordedAt,
                                  HistoryAction action, String reason, String beforeState, String afterState,
                                  String matching) {}
    public record NamedCount(long id, String name, long count) {}
    public record Dashboard(long open, long inProgress, long seats, long filled, long remaining, BigDecimal fulfillment,
                            List<NamedCount> inDemandSkills, List<NamedCount> highAllocation, List<NamedCount> atRisk) {}
    public record Option(long id, String name) {}
    public record Catalog(List<Option> departments, List<Option> positions, List<Option> skills) {}
}
