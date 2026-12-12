package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.ProjectService.*;
import static com.skilldevelopment.staffing.StaffingAccess.*;
import static com.skilldevelopment.staffing.StaffingModels.*;
import static java.util.stream.Collectors.groupingBy;

import com.skilldevelopment.profile.OfficialSkillLevels;
import com.skilldevelopment.notification.NotificationOutbox;
import com.skilldevelopment.notification.NotificationOutbox.Kind;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
class StaffingService {
    private final StaffingAccess access;
    private final ProjectRepository projects;
    private final StaffingRepository staffing;
    private final CandidateRepository candidates;
    private final OfficialSkillLevels official;
    private final CandidateMatchingCalculator matching;
    private final StaffingWrites writes;
    private final ProposalRepository proposals;
    private final NotificationOutbox notifications;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    StaffingService(StaffingAccess access, ProjectRepository projects, StaffingRepository staffing,
                    CandidateRepository candidates, OfficialSkillLevels official, CandidateMatchingCalculator matching,
                    StaffingWrites writes, ProposalRepository proposals, NotificationOutbox notifications,
                    JdbcTemplate jdbc, ObjectMapper json) {
        this.access = access;
        this.projects = projects;
        this.staffing = staffing;
        this.candidates = candidates;
        this.official = official;
        this.matching = matching;
        this.writes = writes;
        this.proposals = proposals;
        this.notifications = notifications;
        this.jdbc = jdbc;
        this.json = json;
    }

    private record Target(Project project, Role role) {}

    public Page<Candidate> candidates(Jwt token, long roleId, String name, boolean shortlist,
                                      boolean proposed, Paging paging) {
        var actor = access.actor(token);
        var target = target(roleId, false);
        access.visible(actor, target.project(), target.role());
        var page = candidates.candidates(actor, roleId, name.strip(), shortlist, proposed, paging);
        var employees = page.items().stream().map(CandidateRow::employeeId).toList();
        var requirements = projects.requirements(roleId);
        var levels = levels(employees, requirements);
        var role = target.role();
        var workload = staffing.workload(employees, role.startsOn(), role.endsOn(), 0).stream()
                .collect(groupingBy(Workload.Allocation::employeeId));
        var history = candidates.experience(employees).stream().collect(groupingBy(Experience::employeeId));
        return paging.of(page.items().stream().map(row -> {
            long id = row.employeeId();
            return new Candidate(row, matching.calculate(requirements, levels.getOrDefault(id, Map.of())),
                    Workload.peak(workload.getOrDefault(id, List.of()), role.startsOn(), role.endsOn()),
                    history.getOrDefault(id, List.of()));
        }).toList(), page.total());
    }

    public Match selfMatch(Jwt token, long roleId) {
        var actor = access.actor(token);
        var target = target(roleId, false);
        access.visible(actor, target.project(), target.role());
        return match(actor.id(), roleId);
    }

    public Page<Assignment> assignments(Jwt token, Long project, Paging paging) {
        return assignments(token, project, paging, AssignmentFilters.EMPTY);
    }

    public Page<Assignment> assignments(Jwt token, Long project, Paging paging, AssignmentFilters filters) {
        return staffing.assignments(access.actor(token), project, paging, filters);
    }

    public AssignmentFilterOptions assignmentFilterOptions(Jwt token) {
        return staffing.assignmentFilterOptions(access.actor(token));
    }

    public Page<AssignmentEvent> history(Jwt token, long project, Paging paging) {
        access.actor(token);
        projects.project(project, false);
        return staffing.history(project, paging);
    }

    public Dashboard dashboard(Jwt token) {
        return staffing.dashboard(access.actor(token).role() == PortalRole.HR, today());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void shortlist(Jwt token, long roleId, long employee, boolean add) {
        var target = target(roleId, true);
        var actor = access.lock(token, employee);
        if (add) {
            access.employee(actor, employee);
            accepting(target);
            if (!shortlisted(roleId, employee)) {
                jdbc.update("INSERT INTO staffing_shortlist(role_id,employee_id,added_by) VALUES (?,?,?)",
                        roleId, employee, actor.id());
                for (var owner : proposals.currentOwners(roleId, employee)) {
                    notifications.workflow(Kind.STAFF_SHORTLIST, Long.toString(owner.id()), employee, owner.id(), owner.managerId());
                }
            }
        } else {
            jdbc.update("DELETE FROM staffing_shortlist WHERE role_id=? AND employee_id=?", roleId, employee);
        }
    }

    public Page<ProposalDetails> proposals(Jwt token, String search, ProposalStatus status, Long proposalId, Paging paging) {
        var page = proposals.page(access.actor(token), search, status, proposalId, paging);
        return paging.of(page.items().stream().map(proposal -> {
            var allocations = staffing.workload(List.of(proposal.employeeId()), proposal.startsOn(), proposal.endsOn(), 0);
            return new ProposalDetails(proposal, match(proposal.employeeId(), proposal.roleId()).score(),
                    Workload.peak(allocations, proposal.startsOn(), proposal.endsOn()));
        }).toList(), page.total());
    }

    public List<ProposalEvent> proposalHistory(Jwt token, long id) {
        return proposals.history(access.actor(token), id);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Proposal decideProposal(Jwt token, long id, ProposalDecision input) {
        var target = target(proposals.role(id), true);
        var before = proposals.get(access.actor(token), id);
        var actor = access.lock(token, before.employeeId());
        requireHr(actor);
        var proposal = proposals.get(actor, id);
        validateProposal(proposal, input.version());
        accepting(target);
        if (input.status() != ProposalStatus.UNDER_REVIEW && input.status() != ProposalStatus.NOT_SELECTED) {
            throw bad("Chọn đang cân nhắc hoặc không lựa chọn");
        }
        if (proposal.status() == input.status()) return proposal;
        String reason = text(input.reason());
        if (input.status() == ProposalStatus.NOT_SELECTED && reason.isEmpty()) {
            throw bad("Cần nhập lý do không lựa chọn");
        }
        proposals.decide(actor, proposal, input.status(), reason.isEmpty() ? null : reason);
        var result = proposals.get(actor, id);
        notifyProposal(result.id(), result.version(), result.employeeId(), result.managerId());
        return result;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Assignment assignProposal(Jwt token, long id, ProposalAssignment input) {
        var target = target(proposals.role(id), true);
        var before = proposals.get(access.actor(token), id);
        var actor = access.lock(token, before.employeeId());
        requireHr(actor);
        var proposal = proposals.get(actor, id);
        validateProposal(proposal, input.proposalVersion());
        return assign(target, actor, proposal.employeeId(), input.assignment());
    }

    private static void validateProposal(Proposal proposal, long expectedVersion) {
        version(expectedVersion, proposal.version());
        if (proposal.status() != ProposalStatus.PENDING && proposal.status() != ProposalStatus.UNDER_REVIEW) {
            throw conflict("Đề xuất đã kết thúc");
        }
    }

    private static void requireHr(Actor actor) {
        if (actor.role() != PortalRole.HR) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void propose(Jwt token, long roleId, long employee) {
        var target = target(roleId, true);
        var actor = access.lock(token, employee);
        access.visible(actor, target.project(), target.role());
        access.employee(actor, employee);
        accepting(target);
        if (proposed(roleId, employee, actor.id())) return;
        if (target.role().filled() >= target.role().seats()) throw conflict("Vai trò đã đủ người");
        if (staffing.hasDuplicate(roleId, employee)) throw conflict("Nhân viên đã được phân công vào vai trò này");
        long id = writes.insert("INSERT INTO staffing_proposals(role_id,employee_id,manager_id) VALUES (?,?,?)",
                roleId, employee, actor.id());
        notifications.workflow(Kind.STAFF_PROPOSAL_CREATED, Long.toString(id), employee, id, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Assignment assign(Jwt token, long roleId, long employee, AssignmentInput input) {
        var target = target(roleId, true);
        var actor = access.lock(token, employee);
        requireHr(actor);
        return assign(target, actor, employee, input);
    }

    private Assignment assign(Target target, Actor actor, long employee, AssignmentInput input) {
        long roleId = target.role().id();
        accepting(target);
        access.employee(actor, employee);
        if (staffing.hasDuplicate(roleId, employee)) throw conflict("Nhân viên đã được phân công vào vai trò này");
        if (target.role().filled() >= target.role().seats()) throw conflict("Vai trò đã đủ người");
        validateAllocation(target.role(), employee, input, 0);
        Match current = match(employee, roleId);
        String reason = text(input.reason());
        if (current.missing() > 0 && reason.isEmpty()) throw conflict("Cần ghi lý do ngoại lệ vì còn kỹ năng chưa đáp ứng");
        try {
            long id = writes.insert("""
                    INSERT INTO staffing_assignments(role_id,employee_id,starts_on,ends_on,allocation,status,assigned_by)
                    VALUES (?,?,?,?,?,'ACTIVE',?)
                    """, roleId, employee, input.startsOn(), input.endsOn(), input.allocation(), actor.id());
            Assignment created = staffing.assignment(id);
            event(actor, HistoryAction.ASSIGNED, reason, null, created, current);
            for (var owner : proposals.assigned(actor, created)) {
                var proposal = proposals.get(actor, owner.id());
                notifyProposal(owner.id(), proposal.version(), employee, owner.managerId());
            }
            if (target.role().filled() + 1 >= target.role().seats()) proposals.closeRole(roleId, "ROLE_FULL");
            return created;
        } catch (DuplicateKeyException e) {
            throw conflict("Nhân viên đã được phân công vào vai trò này");
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Assignment update(Jwt token, long id, AssignmentInput input) {
        var target = target(staffing.assignment(id).roleId(), true);
        var before = staffing.assignment(id);
        var actor = access.lock(token, before.employeeId());
        version(input.version(), before.version());
        active(target, before);
        if (!access.employeeActive(before.employeeId()) && (input.allocation() > before.allocation()
                || !within(input.startsOn(), input.endsOn(), before.startsOn(), before.endsOn()))) {
            throw conflict("Tài khoản Employee đang bị khóa. Chỉ có thể giảm tỷ lệ hoặc thu hẹp khoảng ngày phân công.");
        }
        validateAllocation(target.role(), before.employeeId(), input, id);
        jdbc.update("""
                UPDATE staffing_assignments SET starts_on=?,ends_on=?,allocation=?,version=version+1 WHERE id=?
                """, input.startsOn(), input.endsOn(), input.allocation(), id);
        var after = staffing.assignment(id);
        event(actor, HistoryAction.UPDATED, input.reason(), before, after, null);
        return after;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Assignment finish(Jwt token, long id, AssignmentDecision input) {
        var target = target(staffing.assignment(id).roleId(), true);
        var before = staffing.assignment(id);
        var actor = access.lock(token, before.employeeId());
        if (input.status() != AssignmentStatus.ACTIVE && before.status() == input.status()) return before;
        version(input.version(), before.version());
        active(target, before);
        if (input.status() == AssignmentStatus.ACTIVE) throw bad("Chọn hoàn thành hoặc hủy phân công");
        return finish(actor, target.project(), before, input.status(), input.actualStart(), input.actualEnd(), input.reason());
    }

    // Called inside the project transition transaction, with its project row already locked.
    void closeProject(Jwt token, Project project, Transition transition, List<Assignment> active) {
        var actor = access.lock(token, active.stream().mapToLong(Assignment::employeeId).toArray());
        boolean completed = transition.status() == ProjectStatus.COMPLETED;
        LocalDate end = transition.actualEnd();
        if (completed && (end == null || end.isBefore(project.startsOn()) || end.isAfter(today()))) {
            throw bad("Cần ngày hoàn thành thực tế hợp lệ");
        }
        if (completed && active.stream().anyMatch(a -> a.startsOn().isAfter(end))) {
            throw conflict("Hãy xử lý phân công chưa bắt đầu trước khi hoàn thành dự án");
        }
        for (Assignment a : active) {
            finish(actor, project, a, completed ? AssignmentStatus.COMPLETED : AssignmentStatus.CANCELLED,
                    completed ? a.startsOn() : null, completed && a.endsOn().isBefore(end) ? a.endsOn() : end,
                    transition.reason());
        }
    }

    private Assignment finish(Actor actor, Project project, Assignment before, AssignmentStatus status,
                              LocalDate actualStart, LocalDate actualEnd, String reason) {
        if (status == AssignmentStatus.COMPLETED) {
            if (actualStart == null || actualEnd == null || actualEnd.isAfter(today())) {
                throw bad("Cần nhập ngày tham gia và ngày kết thúc thực tế");
            }
            dates(actualStart, actualEnd);
            if (!within(actualStart, actualEnd, before.startsOn(), before.endsOn())) {
                throw bad("Ngày thực tế phải nằm trong khoảng phân công");
            }
            jdbc.update("""
                    INSERT INTO staffing_project_history(assignment_id,employee_id,project_name,role_name,description,
                                                         started_on,ended_on) VALUES (?,?,?,?,?,?,?)
                    """, before.id(), before.employeeId(), project.name(), before.roleName(), project.description(),
                    actualStart, actualEnd);
        } else {
            actualEnd = null;
        }
        jdbc.update("UPDATE staffing_assignments SET status=?,actual_end=?,version=version+1 WHERE id=?",
                status.name(), actualEnd, before.id());
        var updated = staffing.assignment(before.id());
        event(actor, HistoryAction.valueOf(status.name()), reason, before, updated, null);
        return updated;
    }

    private void validateAllocation(Role role, long employee, AssignmentInput input, long except) {
        dates(input.startsOn(), input.endsOn());
        if (!within(input.startsOn(), input.endsOn(), role.startsOn(), role.endsOn())) {
            throw bad("Thời gian phân công phải nằm trong khoảng thời gian vai trò");
        }
        var existing = staffing.workload(List.of(employee), input.startsOn(), input.endsOn(), except);
        if (Workload.peak(existing, input.startsOn(), input.endsOn()) + input.allocation() > 100) {
            throw conflict("Phân bổ được ghi nhận vượt 100% trong khoảng thời gian giao nhau");
        }
    }

    private Target target(long roleId, boolean lock) {
        Project project = projects.project(projects.projectId(roleId), lock);
        return new Target(project, projects.role(roleId));
    }

    private Match match(long employee, long role) {
        var requirements = projects.requirements(role);
        var levels = levels(List.of(employee), requirements);
        return matching.calculate(requirements, levels.getOrDefault(employee, Map.of()));
    }

    private Map<Long, Map<Long,Integer>> levels(List<Long> employees, List<Requirement> requirements) {
        Map<Long, Map<Long,Integer>> result = new HashMap<>();
        for (var level : official.find(employees, requirements.stream().map(Requirement::skillId).toList())) {
            result.computeIfAbsent(level.employeeId(), id -> new HashMap<>()).put(level.skillId(), level.level());
        }
        return result;
    }

    private boolean shortlisted(long role, long employee) {
        return jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM staffing_shortlist WHERE role_id=? AND employee_id=?)
                """, Boolean.class, role, employee);
    }

    private boolean proposed(long role, long employee, long manager) {
        return jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM staffing_proposals WHERE role_id=? AND employee_id=? AND manager_id=?)
                """, Boolean.class, role, employee, manager);
    }

    private void notifyProposal(long id, long version, long employee, long manager) {
        notifications.workflow(Kind.STAFF_PROPOSAL_RESULT, id + ":" + version, employee, id, manager);
    }

    private void event(Actor actor, HistoryAction action, String reason, Assignment before, Assignment after, Match match) {
        jdbc.update("""
                INSERT INTO staffing_assignment_events(assignment_id,actor_id,action,reason,before_state,after_state,matching)
                VALUES (?,?,?,?,?,?,?)
                """, after.id(), actor.id(), action.name(), text(reason), before == null ? null : json.writeValueAsString(before),
                json.writeValueAsString(after), match == null ? null : json.writeValueAsString(match));
        Kind kind = switch (action) {
            case ASSIGNED -> Kind.STAFF_ASSIGN_CREATED;
            case UPDATED -> Kind.STAFF_ASSIGN_UPDATED;
            case CANCELLED -> Kind.STAFF_ASSIGN_CANCELLED;
            case COMPLETED -> Kind.STAFF_ASSIGN_COMPLETED;
        };
        notifications.workflow(kind, after.id() + ":" + after.version(), after.employeeId(), after.id(), null);
    }

    private void active(Target target, Assignment assignment) {
        if (!target.project().status().acceptsStaffing() || assignment.status() != AssignmentStatus.ACTIVE) {
            throw conflict("Phân công hoặc dự án đã kết thúc");
        }
    }

    private void accepting(Target target) {
        if (!target.project().status().acceptsStaffing() || !target.role().recruiting()) {
            throw conflict("Vai trò hiện không tuyển chọn");
        }
    }

    static LocalDate today() { return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")); }
}
