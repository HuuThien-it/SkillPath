-- Apply once after 24 on the selected SkillPath schema.
ALTER TABLE staffing_proposals
    ADD COLUMN id BIGINT NOT NULL AUTO_INCREMENT UNIQUE,
    ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN assignment_id BIGINT NULL,
    ADD COLUMN closure_reason VARCHAR(40) NULL,
    ADD CONSTRAINT fk_proposal_assignment FOREIGN KEY (assignment_id) REFERENCES staffing_assignments(id),
    ADD CONSTRAINT ck_proposal_status CHECK (status IN ('PENDING','UNDER_REVIEW','NOT_SELECTED','ASSIGNED','CLOSED')),
    ADD INDEX idx_proposals_state (status,id),
    ADD INDEX idx_proposals_manager (manager_id,id);

UPDATE staffing_proposals sp
JOIN staffing_roles r ON r.id=sp.role_id
JOIN staffing_projects p ON p.id=r.project_id
JOIN user_accounts e ON e.id=sp.employee_id
LEFT JOIN manager_employee_scope ms ON ms.employee_id=sp.employee_id AND ms.manager_id=sp.manager_id
LEFT JOIN staffing_assignments a ON a.role_id=sp.role_id AND a.reserved_employee=sp.employee_id
SET sp.assignment_id=a.id,
    sp.status=CASE
        WHEN a.id IS NOT NULL THEN 'ASSIGNED'
        WHEN p.status NOT IN ('OPEN','IN_PROGRESS') OR NOT p.published OR NOT r.recruiting
             OR NOT e.active OR e.role<>'EMPLOYEE' OR ms.manager_id IS NULL
             OR (SELECT COUNT(*) FROM staffing_assignments reserved
                 WHERE reserved.role_id=r.id AND reserved.status<>'CANCELLED')>=r.seats THEN 'CLOSED'
        ELSE 'PENDING' END,
    sp.closure_reason=CASE
        WHEN a.id IS NOT NULL THEN NULL
        WHEN p.status NOT IN ('OPEN','IN_PROGRESS') OR NOT p.published THEN 'PROJECT_INACTIVE'
        WHEN NOT r.recruiting THEN 'ROLE_NOT_RECRUITING'
        WHEN NOT e.active OR e.role<>'EMPLOYEE' THEN 'EMPLOYEE_INACTIVE'
        WHEN ms.manager_id IS NULL THEN 'MANAGER_SCOPE_REVOKED'
        WHEN (SELECT COUNT(*) FROM staffing_assignments reserved
              WHERE reserved.role_id=r.id AND reserved.status<>'CANCELLED')>=r.seats THEN 'ROLE_FULL'
        ELSE NULL END;

CREATE TABLE staffing_proposal_events (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    proposal_id BIGINT NOT NULL,
    status VARCHAR(16) NOT NULL,
    actor_id BIGINT NULL,
    reason VARCHAR(600) NULL,
    recorded_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (proposal_id) REFERENCES staffing_proposals(id),
    FOREIGN KEY (actor_id) REFERENCES user_accounts(id),
    INDEX (proposal_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

GRANT UPDATE ON skill_development_db.staffing_proposals TO 'skill_app'@'localhost';
GRANT SELECT, INSERT ON skill_development_db.staffing_proposal_events TO 'skill_app'@'localhost';
