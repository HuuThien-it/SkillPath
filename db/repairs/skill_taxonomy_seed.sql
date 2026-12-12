-- Optional after migration 23. Source this UTF-8 file using a utf8mb4 MySQL client.
-- Preview by default. SET @skill_taxonomy_apply = 1 in the same session to apply.
-- Levels qualify only with the exact migration-23 label (intact or ASCII-damaged),
-- an empty description, and no HR audit history. Category labels are encoding-only repairs.
START TRANSACTION;
SET @skill_taxonomy_utf8 = (HEX('Cấp') = '43E1BAA570');

CREATE TEMPORARY TABLE taxonomy_seed_repair (
    code VARCHAR(20) PRIMARY KEY,
    original_label VARCHAR(120) NOT NULL,
    damaged_label VARCHAR(120) NOT NULL,
    proposed_label VARCHAR(120) NOT NULL,
    proposed_description VARCHAR(500) NOT NULL,
    is_level BOOLEAN NOT NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO taxonomy_seed_repair VALUES
    ('1', 'Cấp 1', 'C?p 1', 'Nhận biết', 'Hiểu khái niệm cơ bản, cần được hướng dẫn.', TRUE),
    ('2', 'Cấp 2', 'C?p 2', 'Cơ bản', 'Thực hiện công việc đơn giản với sự hỗ trợ.', TRUE),
    ('3', 'Cấp 3', 'C?p 3', 'Thành thạo', 'Thực hiện công việc độc lập trong phạm vi thông thường.', TRUE),
    ('4', 'Cấp 4', 'C?p 4', 'Nâng cao', 'Xử lý vấn đề phức tạp và hỗ trợ đồng nghiệp.', TRUE),
    ('5', 'Cấp 5', 'C?p 5', 'Chuyên gia', 'Định hướng chuyên môn, giải quyết vấn đề khó và dẫn dắt người khác.', TRUE),
    ('TECHNICAL', 'Chuyên môn', 'Chuy?n m?n', 'Chuyên môn', '', FALSE),
    ('SOFT', 'Kỹ năng mềm', 'K? n?ng m?m', 'Kỹ năng mềm', '', FALSE);

SELECT @skill_taxonomy_utf8 AS utf8_input_ok, COALESCE(@skill_taxonomy_apply, 0) AS apply_requested;

SELECT t.code, t.label AS existing_label, r.proposed_label, r.proposed_description
FROM skill_taxonomy_descriptions t
JOIN taxonomy_seed_repair r ON r.code = t.code
WHERE @skill_taxonomy_utf8 = 1 AND OCTET_LENGTH(t.description) = 0
  AND (CAST(t.label AS BINARY) = CAST(r.damaged_label AS BINARY)
       OR (r.is_level AND CAST(t.label AS BINARY) = CAST(r.original_label AS BINARY)))
  AND NOT EXISTS (SELECT 1 FROM skill_taxonomy_audit a WHERE a.code = t.code)
ORDER BY t.code;

UPDATE skill_taxonomy_descriptions t
JOIN taxonomy_seed_repair r ON r.code = t.code
SET t.label = r.proposed_label, t.description = r.proposed_description
WHERE @skill_taxonomy_utf8 = 1 AND COALESCE(@skill_taxonomy_apply, 0) = 1
  AND OCTET_LENGTH(t.description) = 0
  AND (CAST(t.label AS BINARY) = CAST(r.damaged_label AS BINARY)
       OR (r.is_level AND CAST(t.label AS BINARY) = CAST(r.original_label AS BINARY)))
  AND NOT EXISTS (SELECT 1 FROM skill_taxonomy_audit a WHERE a.code = t.code);

SELECT ROW_COUNT() AS rows_changed;
DROP TEMPORARY TABLE taxonomy_seed_repair;
COMMIT;
