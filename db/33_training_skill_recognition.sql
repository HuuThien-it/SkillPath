-- Apply after 32 in the intended schema. No automatic backfill or skill changes.
ALTER TABLE skill_update_requests
    ADD COLUMN training_enrollment_id BIGINT NULL,
    ADD CONSTRAINT uq_skill_request_training UNIQUE (training_enrollment_id),
    ADD CONSTRAINT fk_skill_request_training FOREIGN KEY (training_enrollment_id) REFERENCES training_enrollments(id);
-- Existing skill_app privileges on skill_update_requests cover the added column.
