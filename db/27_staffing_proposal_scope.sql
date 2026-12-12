-- Apply once after 26 on the selected SkillPath schema.
-- Capture access loss in the source transaction so restoring scope does not reopen a proposal.
DELIMITER //
CREATE TRIGGER staffing_proposal_on_account_scope_change
AFTER UPDATE ON user_accounts
FOR EACH ROW
BEGIN
    IF (OLD.active AND NOT NEW.active) OR OLD.role<>NEW.role
       OR NOT (OLD.department_id <=> NEW.department_id) THEN
        UPDATE staffing_proposals
        SET status='CLOSED',
            closure_reason=CASE WHEN employee_id=NEW.id AND (NOT NEW.active OR NEW.role<>'EMPLOYEE')
                                THEN 'EMPLOYEE_INACTIVE' ELSE 'MANAGER_SCOPE_REVOKED' END,
            version=version+1
        WHERE status IN ('PENDING','UNDER_REVIEW') AND (employee_id=NEW.id OR manager_id=NEW.id);
    END IF;
END//
CREATE TRIGGER staffing_proposal_on_manager_change
AFTER UPDATE ON employee_manager_assignments
FOR EACH ROW
BEGIN
    IF OLD.manager_id<>NEW.manager_id THEN
        UPDATE staffing_proposals SET status='CLOSED',closure_reason='MANAGER_SCOPE_REVOKED',version=version+1
        WHERE employee_id=OLD.employee_id AND manager_id=OLD.manager_id AND status IN ('PENDING','UNDER_REVIEW');
    END IF;
END//
CREATE TRIGGER staffing_proposal_on_manager_removal
AFTER DELETE ON employee_manager_assignments
FOR EACH ROW
BEGIN
    UPDATE staffing_proposals SET status='CLOSED',closure_reason='MANAGER_SCOPE_REVOKED',version=version+1
    WHERE employee_id=OLD.employee_id AND manager_id=OLD.manager_id AND status IN ('PENDING','UNDER_REVIEW');
END//
DELIMITER ;
