package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingAccess.*;
import static com.skilldevelopment.staffing.StaffingModels.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
class ProjectService {
    private final ProjectRepository projects;
    private final StaffingRepository assignments;
    private final StaffingAccess access;
    private final StaffingService staffing;
    private final StaffingWrites writes;
    private final ProposalRepository proposals;
    private final JdbcTemplate jdbc;

    ProjectService(ProjectRepository projects, StaffingRepository assignments, StaffingAccess access,
                   StaffingService staffing, StaffingWrites writes, ProposalRepository proposals, JdbcTemplate jdbc) {
        this.projects = projects;
        this.assignments = assignments;
        this.access = access;
        this.staffing = staffing;
        this.writes = writes;
        this.proposals = proposals;
        this.jdbc = jdbc;
    }

    public Page<Project> list(Jwt token, ProjectStatus status, String search, Paging paging) {
        return projects.list(access.actor(token), status, search.strip(), paging);
    }

    public ProjectDetails details(Jwt token, long id) {
        Actor actor = access.actor(token);
        Project project = projects.project(id, false);
        access.visible(actor, project);
        boolean hr = actor.role() == PortalRole.HR;
        var roles = projects.roles(id, !hr);
        var ids = roles.stream().map(Role::id).toList();
        var requirements = new HashMap<Long, List<Requirement>>();
        var impact = new HashMap<Long, Integer>();
        if (hr) assignments.requirementImpact(ids).forEach(row -> impact.put(row.roleId(), row.count()));
        for (var row : projects.requirements(ids)) {
            requirements.computeIfAbsent(row.roleId(), key -> new ArrayList<>()).add(row.requirement());
        }
        return new ProjectDetails(project, roles.stream().map(role -> new RoleDetails(role,
                requirements.getOrDefault(role.id(), List.of()), impact.getOrDefault(role.id(), 0))).toList());
    }

    public Catalog catalog(Jwt token) {
        access.actor(token);
        return new Catalog(projects.options("departments"), projects.options("job_positions"), projects.options("skills"));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Project save(Jwt token, Long id, ProjectInput input) {
        Project old = id == null ? null : projects.project(id, true);
        access.lock(token);
        dates(input.startsOn(), input.endsOn());
        if (input.departmentId() != null && (old == null || !Objects.equals(old.departmentId(), input.departmentId()))) {
            projects.requireActive("departments", input.departmentId());
        }
        String code = input.code().toUpperCase(Locale.ROOT);
        try {
            if (old == null) {
                id = writes.insert("""
                        INSERT INTO staffing_projects(code,name,description,starts_on,ends_on,department_id,published)
                        VALUES (?,?,?,?,?,?,?)
                        """, code, input.name().strip(), text(input.description()), input.startsOn(), input.endsOn(),
                        input.departmentId(), input.published());
            } else {
                version(input.version(), old.version());
                editable(old);
                if (projects.roles(id, false).stream().anyMatch(role ->
                        !within(role.startsOn(), role.endsOn(), input.startsOn(), input.endsOn()))) {
                    throw conflict("Ngày dự án phải bao gồm thời gian của tất cả vai trò");
                }
                jdbc.update("""
                        UPDATE staffing_projects SET code=?,name=?,description=?,starts_on=?,ends_on=?,department_id=?,
                               published=?,version=version+1 WHERE id=?
                        """, code, input.name().strip(), text(input.description()), input.startsOn(),
                        input.endsOn(), input.departmentId(), input.published(), id);
                if (!input.published()) proposals.closeProject(id);
            }
            return projects.project(id, false);
        } catch (DuplicateKeyException e) {
            throw conflict("Mã dự án đã được sử dụng");
        }
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Project transition(Jwt token, long id, Transition input) {
        Project project = projects.project(id, true);
        if (project.status() == input.status()) {
            access.lock(token);
            return project;
        }
        version(input.version(), project.version());
        if (!project.status().canTransitionTo(input.status())) throw conflict("Chuyển trạng thái dự án không hợp lệ");
        if (input.status().terminal()) {
            staffing.closeProject(token, project, input, assignments.activeAssignments(id));
            proposals.closeProject(id);
        } else {
            access.lock(token);
        }
        jdbc.update("UPDATE staffing_projects SET status=?,version=version+1 WHERE id=?", input.status().name(), id);
        return projects.project(id, false);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoleDetails saveRole(Jwt token, long projectId, Long roleId, RoleInput input) {
        Project project = projects.project(projectId, true);
        access.lock(token);
        editable(project);
        dates(input.startsOn(), input.endsOn());
        if (!within(input.startsOn(), input.endsOn(), project.startsOn(), project.endsOn())) {
            throw bad("Thời gian của vai trò phải nằm trong khoảng thời gian dự án");
        }
        Role old = roleId == null ? null : projects.role(roleId);
        if (old != null && old.projectId() != projectId) throw missing();
        if (old == null && projects.roles(projectId, false).size() >= 50) throw conflict("Dự án đã có 50 vai trò");
        List<Requirement> previous = old == null ? List.of() : projects.requirements(roleId);
        var requirements = requirements(input, previous);
        Long template = input.templatePositionId() != null ? input.templatePositionId()
                : old == null ? null : old.templatePositionId();
        if (old != null) {
            version(input.version(), old.version());
            if (input.seats() < old.filled()) throw conflict("Số suất cần không thể thấp hơn số đã phân công");
            boolean outside = assignments.activeAssignments(projectId).stream().filter(row -> row.roleId() == old.id())
                    .anyMatch(row -> !within(row.startsOn(), row.endsOn(), input.startsOn(), input.endsOn()));
            if (outside) throw conflict("Thời gian vai trò phải bao gồm các phân công còn hiệu lực");
            var prior = new HashMap<Long, RequirementInput>();
            previous.forEach(req -> prior.put(req.skillId(), new RequirementInput(req.skillId(), req.minimumLevel(), java.math.BigDecimal.valueOf(req.weight()), req.type())));
            if (old.filled() > 0 && !prior.equals(requirements) && !Boolean.TRUE.equals(input.acknowledgeImpact())) {
                throw conflict("Thay đổi yêu cầu ảnh hưởng vai trò đã có phân công. Hãy xác nhận sau khi xem lại.");
            }
        }
        try {
            if (old == null) {
                roleId = writes.insert("""
                        INSERT INTO staffing_roles(project_id,name,description,seats,starts_on,ends_on,recruiting,template_position_id)
                        VALUES (?,?,?,?,?,?,?,?)
                        """, projectId, input.name().strip(), text(input.description()), input.seats(), input.startsOn(),
                        input.endsOn(), input.recruiting(), template);
            } else {
                jdbc.update("""
                        UPDATE staffing_roles SET name=?,description=?,seats=?,starts_on=?,ends_on=?,recruiting=?,
                               template_position_id=?,version=version+1 WHERE id=?
                        """, input.name().strip(), text(input.description()), input.seats(), input.startsOn(),
                        input.endsOn(), input.recruiting(), template, roleId);
                if (!input.recruiting()) proposals.closeRole(roleId, "ROLE_NOT_RECRUITING");
                else if (old.filled() >= input.seats()) proposals.closeRole(roleId, "ROLE_FULL");
                jdbc.update("DELETE FROM staffing_requirements WHERE role_id=?", roleId);
            }
            final long savedId = roleId;
            jdbc.batchUpdate("INSERT INTO staffing_requirements(role_id,skill_id,minimum_level,weight,requirement_type) VALUES (?,?,?,?,?)",
                    requirements.values().stream().map(req -> new Object[]{savedId, req.skillId(), req.minimumLevel(),
                            req.weight().intValueExact(), req.type().name()}).toList());
            int below = assignments.requirementImpact(List.of(savedId)).stream().mapToInt(StaffingRepository.Impact::count).sum();
            return new RoleDetails(projects.role(savedId), projects.requirements(savedId), below);
        } catch (DuplicateKeyException e) {
            throw conflict("Tên vai trò đã tồn tại trong dự án");
        }
    }

    private Map<Long, RequirementInput> requirements(RoleInput input, List<Requirement> previous) {
        if (input.templatePositionId() != null && !input.requirements().isEmpty()) {
            throw bad("Chọn mẫu vị trí hoặc nhập danh sách kỹ năng");
        }
        List<RequirementInput> chosen = input.templatePositionId() == null ? input.requirements()
                : projects.template(input.templatePositionId());
        if (chosen.size() > 200) throw bad("Vai trò hỗ trợ tối đa 200 yêu cầu");
        var existing = new HashMap<Long, Requirement>();
        previous.forEach(req -> existing.put(req.skillId(), req));
        var result = new HashMap<Long, RequirementInput>();
        for (var req : chosen) {
            var prior = input.templatePositionId() == null ? existing.get(req.skillId()) : null;
            int weight = req.weight() != null ? req.weight().intValueExact() : prior != null ? prior.weight() : 1;
            var type = req.type() != null ? req.type() : prior != null ? prior.type() : RequirementType.PREFERRED;
            var policy = new RequirementInput(req.skillId(), req.minimumLevel(), java.math.BigDecimal.valueOf(weight), type);
            if (result.putIfAbsent(req.skillId(), policy) != null) throw bad("Kỹ năng yêu cầu bị trùng");
        }
        if (!projects.allNewSkillsActive(result.keySet().stream().filter(id -> !existing.containsKey(id)).toList())) {
            throw bad("Kỹ năng mới phải thuộc danh mục đang hoạt động");
        }
        return result;
    }

    private static void editable(Project project) {
        if (project.status().terminal()) throw conflict("Dự án đã kết thúc");
    }

    static boolean within(LocalDate starts, LocalDate ends, LocalDate min, LocalDate max) {
        return !starts.isBefore(min) && !ends.isAfter(max);
    }

    static void dates(LocalDate starts, LocalDate ends) {
        if (ends.isBefore(starts) || starts.getYear() < 1000 || ends.getYear() > 9999) {
            throw bad("Khoảng thời gian không hợp lệ");
        }
    }

    static String text(String value) { return value == null ? "" : value.strip(); }
}
