-- Apply once after 28 in the selected SkillPath schema.
-- Existing requirements remain preferred with equal weight.
ALTER TABLE staffing_requirements
    ADD COLUMN weight INT NOT NULL DEFAULT 1 CHECK (weight BETWEEN 1 AND 100),
    ADD COLUMN requirement_type VARCHAR(12) NOT NULL DEFAULT 'PREFERRED'
        CHECK (requirement_type IN ('PREFERRED','MANDATORY'));
