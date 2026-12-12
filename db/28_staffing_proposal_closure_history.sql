-- Apply once after 27 to the selected SkillPath schema.
-- Forward-only audit. Existing CLOSED rows have no trustworthy event time to backfill.
DELIMITER //
CREATE TRIGGER staffing_proposal_on_closed
AFTER UPDATE ON staffing_proposals
FOR EACH ROW
BEGIN
    IF OLD.status IN ('PENDING','UNDER_REVIEW') AND NEW.status='CLOSED' THEN
        INSERT INTO staffing_proposal_events (proposal_id,status,actor_id,reason)
        VALUES (NEW.id,'CLOSED',NULL,NEW.closure_reason);
    END IF;
END//
DELIMITER ;
