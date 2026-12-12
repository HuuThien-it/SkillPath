package com.skilldevelopment.staffing;

import static com.skilldevelopment.staffing.StaffingAccess.*;
import static com.skilldevelopment.staffing.StaffingModels.*;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ProposalRepository {
    private static final String LIVE = "sp.status IN ('PENDING','UNDER_REVIEW')";
    private static final String ACTIVE = """
            CASE WHEN p.status NOT IN ('OPEN','IN_PROGRESS') OR NOT p.published THEN 'PROJECT_INACTIVE'
                 WHEN NOT r.recruiting THEN 'ROLE_NOT_RECRUITING'
                 WHEN NOT e.active OR e.role<>'EMPLOYEE' THEN 'EMPLOYEE_INACTIVE'
                 WHEN ms.manager_id IS NULL THEN 'MANAGER_SCOPE_REVOKED'
                 WHEN (SELECT COUNT(*) FROM staffing_assignments a
                       WHERE a.role_id=r.id AND a.status<>'CANCELLED')>=r.seats THEN 'ROLE_FULL'
            END
            """;
    private static final String SOURCE = """
            FROM staffing_proposals sp JOIN staffing_roles r ON r.id=sp.role_id
            JOIN staffing_projects p ON p.id=r.project_id
            JOIN user_accounts e ON e.id=sp.employee_id JOIN user_accounts m ON m.id=sp.manager_id
            LEFT JOIN manager_employee_scope ms ON ms.employee_id=sp.employee_id AND ms.manager_id=sp.manager_id
            """;
    private static final String SCOPED = """
            WITH scoped AS (
              SELECT sp.id, p.id AS project_id, p.name AS project_name, sp.role_id, r.name AS role_name,
                     sp.employee_id, e.full_name AS employee_name, e.username, sp.manager_id,
                     m.full_name AS manager_name, m.username AS manager_username, sp.proposed_at,
                     CASE WHEN %s AND (%s) IS NOT NULL THEN 'CLOSED' ELSE sp.status END AS status,
                     CASE WHEN %s THEN (%s) ELSE sp.closure_reason END AS closure_reason,
                     sp.version, sp.assignment_id, r.starts_on, r.ends_on,
                     EXISTS (SELECT 1 FROM staffing_shortlist sl WHERE sl.role_id=sp.role_id
                             AND sl.employee_id=sp.employee_id) AS shortlisted
              %s
              WHERE (:hr OR (sp.manager_id=:actor AND ms.manager_id IS NOT NULL))
            )
            """.formatted(LIVE, ACTIVE, LIVE, ACTIVE, SOURCE);
    private static final String FILTER = """
            WHERE (:id IS NULL OR id=:id) AND (:status IS NULL OR status=:status) AND (:search IS NULL OR
                REPLACE(LOWER(CONCAT_WS(' ', employee_name, username, manager_name, manager_username, project_name, role_name))
                          COLLATE utf8mb4_bin, 'đ', 'd') COLLATE utf8mb4_0900_ai_ci LIKE :search ESCAPE '!')
            """;
    private final JdbcClient db;

    ProposalRepository(JdbcClient db) { this.db = db; }

    Page<Proposal> page(Actor actor, String search, ProposalStatus status, Long id, Paging paging) {
        var rows = list(actor, search, status, id, "SELECT * FROM scoped " + FILTER + " ORDER BY id DESC LIMIT :size OFFSET :offset")
                .param("size", paging.limit()).param("offset", paging.offset()).query(Proposal.class).list();
        long total = list(actor, search, status, id, "SELECT COUNT(*) FROM scoped " + FILTER).query(Long.class).single();
        return paging.of(rows, total);
    }

    Proposal get(Actor actor, long id) {
        return scoped(actor, "SELECT * FROM scoped WHERE id=:id").param("id", id)
                .query(Proposal.class).optional().orElseThrow(StaffingAccess::missing);
    }

    long role(long id) {
        return db.sql("SELECT role_id FROM staffing_proposals WHERE id=:id").param("id", id).query(Long.class)
                .optional().orElseThrow(StaffingAccess::missing);
    }

    List<ProposalEvent> history(Actor actor, long id) {
        get(actor, id);
        return db.sql("""
                SELECT id,status,actor_id,reason,recorded_at FROM staffing_proposal_events
                WHERE proposal_id=:id ORDER BY id DESC
                """).param("id", id).query(ProposalEvent.class).list();
    }

    void decide(Actor actor, Proposal proposal, ProposalStatus status, String reason) {
        int changed = db.sql("""
                UPDATE staffing_proposals SET status=:status,version=version+1
                WHERE id=:id AND version=:version AND
                """ + LIVE.replace("sp.status", "status")).param("id", proposal.id()).param("version", proposal.version())
                .param("status", status.name()).update();
        if (changed != 1) throw conflict("Đề xuất đã thay đổi");
        record(proposal.id(), status, actor.id(), reason);
    }

    record ProposalOwner(long id, long managerId) {}

    List<ProposalOwner> currentOwners(long role, long employee) {
        return db.sql("""
                SELECT sp.id,sp.manager_id
                """ + SOURCE + " WHERE " + LIVE + """
                 AND sp.role_id=:role AND sp.employee_id=:employee AND ms.manager_id IS NOT NULL
                """).param("role", role).param("employee", employee).query(ProposalOwner.class).list();
    }

    List<ProposalOwner> assigned(Actor actor, Assignment assignment) {
        var owners = currentOwners(assignment.roleId(), assignment.employeeId());
        for (var owner : owners) {
            long id = owner.id();
            db.sql("UPDATE staffing_proposals SET status='ASSIGNED',assignment_id=:assignment,version=version+1 WHERE id=:id")
                    .param("id", id).param("assignment", assignment.id()).update();
            record(id, ProposalStatus.ASSIGNED, actor.id(), null);
        }
        return owners;
    }

    void closeRole(long role, String reason) {
        db.sql("""
                UPDATE staffing_proposals sp SET status='CLOSED',closure_reason=:reason,version=version+1
                WHERE sp.role_id=:role AND
                """ + LIVE).param("role", role).param("reason", reason).update();
    }

    void closeProject(long project) {
        db.sql("""
                UPDATE staffing_proposals sp JOIN staffing_roles r ON r.id=sp.role_id
                SET sp.status='CLOSED',sp.closure_reason='PROJECT_INACTIVE',sp.version=sp.version+1
                WHERE r.project_id=:project AND
                """ + LIVE).param("project", project).update();
    }

    private void record(long id, ProposalStatus status, long actor, String reason) {
        db.sql("""
                INSERT INTO staffing_proposal_events(proposal_id,status,actor_id,reason) VALUES (:id,:status,:actor,:reason)
                """).param("id", id).param("status", status.name()).param("actor", actor).param("reason", reason).update();
    }

    private JdbcClient.StatementSpec list(Actor actor, String search, ProposalStatus status, Long id, String sql) {
        return scoped(actor, sql).param("id", id).param("search", EmployeeSearch.pattern(search))
                .param("status", status == null ? null : status.name());
    }

    private JdbcClient.StatementSpec scoped(Actor actor, String sql) {
        return db.sql(SCOPED + sql).param("actor", actor.id()).param("hr", actor.role() == PortalRole.HR);
    }
}
