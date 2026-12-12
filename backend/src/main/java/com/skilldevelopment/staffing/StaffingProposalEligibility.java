package com.skilldevelopment.staffing;

/** Shared definition of an actionable staffing proposal for queues and delivery. */
public final class StaffingProposalEligibility {
    static final String LIVE = "sp.status IN ('PENDING','UNDER_REVIEW')";
    static final String ACTIVE = """
            CASE WHEN p.status NOT IN ('OPEN','IN_PROGRESS') OR NOT p.published THEN 'PROJECT_INACTIVE'
                 WHEN NOT r.recruiting THEN 'ROLE_NOT_RECRUITING'
                 WHEN NOT e.active OR e.role<>'EMPLOYEE' THEN 'EMPLOYEE_INACTIVE'
                 WHEN ms.manager_id IS NULL THEN 'MANAGER_SCOPE_REVOKED'
                 WHEN (SELECT COUNT(*) FROM staffing_assignments a
                       WHERE a.role_id=r.id AND a.status<>'CANCELLED')>=r.seats THEN 'ROLE_FULL'
            END
            """;
    static final String SOURCE = """
            FROM staffing_proposals sp JOIN staffing_roles r ON r.id=sp.role_id
            JOIN staffing_projects p ON p.id=r.project_id
            JOIN user_accounts e ON e.id=sp.employee_id JOIN user_accounts m ON m.id=sp.manager_id
            LEFT JOIN manager_employee_scope ms ON ms.employee_id=sp.employee_id AND ms.manager_id=sp.manager_id
            """;

    public static final String ACTIONABLE_FOR_NOTIFICATION = """
            EXISTS (SELECT 1
            """ + SOURCE + """
            WHERE sp.id=n.subject_id AND sp.employee_id=n.employee_id AND
            """ + LIVE + " AND (" + ACTIVE + ") IS NULL)";

    private StaffingProposalEligibility() {}
}
