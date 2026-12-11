-- Apply after migration 19. Existing statuses and review records remain valid.
ALTER TABLE skill_update_requests
    DROP CHECK ck_skill_requests_status,
    ADD COLUMN evidence_count_at_return BIGINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT ck_skill_requests_status CHECK (status IN
        ('PENDING_MANAGER','APPROVED_MANAGER','REJECTED','CONFIRMED_HR','EVIDENCE_MANAGER','EVIDENCE_HR'));

ALTER TABLE skill_request_reviews
    DROP INDEX uq_review_request_stage,
    DROP CHECK ck_review_decision,
    MODIFY decision VARCHAR(20) NOT NULL,
    ADD CONSTRAINT ck_review_decision CHECK (decision IN
        ('APPROVED','REJECTED','CONFIRMED','EVIDENCE_REQUESTED','RESUBMITTED')),
    ADD INDEX idx_review_request_stage (request_id, stage, id);
