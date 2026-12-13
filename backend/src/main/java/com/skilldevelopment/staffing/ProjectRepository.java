package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingModels.*;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ProjectRepository {
    private static final String PROJECT = """
            SELECT p.*, d.name AS department,
                COALESCE((SELECT SUM(r.seats) FROM staffing_roles r WHERE r.project_id=p.id),0) AS seats,
                (SELECT COUNT(*) FROM staffing_roles r JOIN staffing_assignments a ON a.role_id=r.id
                    WHERE r.project_id=p.id AND a.status<>'CANCELLED') AS filled
            FROM staffing_projects p LEFT JOIN departments d ON d.id=p.department_id
            """;
    private static final String ROLE = """
            SELECT r.*, (SELECT COUNT(*) FROM staffing_assignments a
                         WHERE a.role_id=r.id AND a.status<>'CANCELLED') AS filled
            FROM staffing_roles r
            """;
    private static final String VISIBLE = "p.published AND p.status IN ('OPEN','IN_PROGRESS')";
    private final JdbcClient db;

    ProjectRepository(JdbcClient db) { this.db = db; }

    Page<Project> list(Actor actor, ProjectStatus status, String search, Paging paging) {
        String where = """
                WHERE (:status IS NULL OR p.status=:status)
                  AND (:search='' OR LOCATE(:search,p.name)>0 OR LOCATE(:search,p.code)>0)
                """ + (actor.role() == PortalRole.HR ? "" : " AND " + VISIBLE);
        var rows = listing(PROJECT + where + " ORDER BY p.starts_on DESC,p.id DESC LIMIT :size OFFSET :offset",
                status, search).param("size", paging.limit()).param("offset", paging.offset())
                .query(Project.class).list();
        long total = listing("SELECT COUNT(*) FROM staffing_projects p " + where, status, search)
                .query(Long.class).single();
        return paging.of(rows, total);
    }

    private JdbcClient.StatementSpec listing(String sql, ProjectStatus status, String search) {
        return db.sql(sql).param("status", status == null ? null : status.name()).param("search", search);
    }

    Project project(long id, boolean lock) {
        // Lock the parent row before computing derived counts or reading children.
        if (lock && db.sql("SELECT id FROM staffing_projects WHERE id=:id FOR UPDATE")
                .param("id", id).query(Long.class).optional().isEmpty()) throw StaffingAccess.missing();
        return db.sql(PROJECT + " WHERE p.id=:id").param("id", id).query(Project.class)
                .optional().orElseThrow(StaffingAccess::missing);
    }

    long projectId(long roleId) {
        return db.sql("SELECT project_id FROM staffing_roles WHERE id=:id").param("id", roleId)
                .query(Long.class).optional().orElseThrow(StaffingAccess::missing);
    }

    Role role(long id) {
        return db.sql(ROLE + " WHERE r.id=:id").param("id", id).query(Role.class)
                .optional().orElseThrow(StaffingAccess::missing);
    }

    List<Role> roles(long projectId, boolean recruitingOnly) {
        return db.sql(ROLE + """
                 WHERE r.project_id=:id AND (:allRoles OR r.recruiting) ORDER BY r.name,r.id
                """).param("id", projectId).param("allRoles", !recruitingOnly).query(Role.class).list();
    }

    record RoleRequirement(long roleId, Requirement requirement) {}

    List<RoleRequirement> requirements(List<Long> roles) {
        if (roles.isEmpty()) return List.of();
        return db.sql("""
                SELECT req.role_id,s.id,s.name,req.minimum_level,req.weight,req.requirement_type
                FROM staffing_requirements req JOIN skills s ON s.id=req.skill_id
                WHERE req.role_id IN (:roles) ORDER BY req.role_id,s.name,s.id
                """).param("roles", roles).query((r, i) -> new RoleRequirement(r.getLong(1),
                new Requirement(r.getLong(2), r.getString(3), r.getInt(4), r.getInt(5), RequirementType.valueOf(r.getString(6))))).list();
    }

    List<Requirement> requirements(long roleId) {
        return requirements(List.of(roleId)).stream().map(RoleRequirement::requirement).toList();
    }

    List<RequirementInput> template(long id) {
        requireActive("job_positions", id);
        return db.sql("""
                SELECT req.skill_id,req.required_level AS minimum_level
                FROM position_skill_requirements req WHERE req.position_id=:id ORDER BY req.skill_id LIMIT 201
                """).param("id", id).query((row, n) -> new RequirementInput(row.getLong(1), row.getInt(2))).list();
    }

    void requireActive(String table, long id) {
        if (!db.sql("SELECT EXISTS (SELECT 1 FROM " + table + " WHERE id=:id AND active)")
                .param("id", id).query(Boolean.class).single()) throw StaffingAccess.bad("Mục danh mục không hoạt động");
    }

    List<Option> options(String table) {
        return db.sql("SELECT id,name FROM " + table + " WHERE active ORDER BY name,id LIMIT 1000")
                .query(Option.class).list();
    }

    boolean allNewSkillsActive(List<Long> ids) {
        return ids.isEmpty() || db.sql("SELECT COUNT(*) FROM skills WHERE active AND id IN (:ids)")
                .param("ids", ids).query(Integer.class).single() == ids.size();
    }
}
