package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.ProjectService.*;
import static com.skilldevelopment.staffing.StaffingAccess.*;
import static com.skilldevelopment.staffing.StaffingModels.*;
import static java.util.stream.Collectors.groupingBy;

import com.skilldevelopment.profile.OfficialSkillLevels;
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
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    StaffingService(StaffingAccess access, ProjectRepository projects, StaffingRepository staffing,
                    CandidateRepository candidates, OfficialSkillLevels official, CandidateMatchingCalculator matching,
                    StaffingWrites writes, JdbcTemplate jdbc, ObjectMapper json) {
        this.access = access;
        this.projects = projects;
        this.staffing = staffing;
        this.candidates = candidates;
        this.official = official;
        this.matching = matching;
        this.writes = writes;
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
        return staffing.assignments(access.actor(token), project, paging);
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
            }
        } else {
            jdbc.update("DELETE FROM staffing_shortlist WHERE role_id=? AND employee_id=?", roleId, employee);
        }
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
        jdbc.update("INSERT INTO staffing_proposals(role_id,employee_id,manager_id) VALUES (?,?,?)",
                    roleId, employee, actor.id());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Assignment assign(Jwt token, long roleId, long employee, AssignmentInput input) {
        var target = target(roleId, true);
        var actor = access.lock(token, employee);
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
        access.employee(actor, before.employeeId());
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

    private void event(Actor actor, HistoryAction action, String reason, Assignment before, Assignment after, Match match) {
        jdbc.update("""
                INSERT INTO staffing_assignment_events(assignment_id,actor_id,action,reason,before_state,after_state,matching)
                VALUES (?,?,?,?,?,?,?)
                """, after.id(), actor.id(), action.name(), text(reason), before == null ? null : json.writeValueAsString(before),
                json.writeValueAsString(after), match == null ? null : json.writeValueAsString(match));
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
