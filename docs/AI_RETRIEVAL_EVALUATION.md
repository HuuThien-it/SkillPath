# V3.6B.3 — Offline retrieval evaluation (baseline)

Corpus `skillpath-kb-v1`, source `1f756e6`. No production code, embedding, provider, database or UI changes. The 40 hand-authored synthetic questions cover all ten topics, accents, aliases/paraphrases, four roles, unknown role, out-of-domain and live-data requests. One primary expected article per answerable question; an empty label means no authorized article sufficiently answers the question. A related but insufficient article counts as a false accept for a negative query. This small convenience set is not an independent representative benchmark; labels need review.

Run `mvn -Dtest=KnowledgeRetrievalEvaluationTest test` from backend. The suite prints per-case predictions and aggregates; its four tests enforce corpus coverage, non-regression floors, zero unauthorized article IDs and determinism. These are **baseline regression checks**, not release approval; known misses stay visible. Run `mvn test` for regression.

## Observed baseline (Java 21 standalone, actual B.1/B.2 payloads)

| Metric | Result |
| --- | --- |
| Top-1 (answerable) | 26/30 (86.67%) |
| Recall@3 (single primary label) | 26/30 (86.67%) |
| MRR@3 | 0.8667 |
| Correct abstentions | 7/10 (70%) |
| False accepts | 3/10 (30%) |
| Unauthorized article IDs returned | 0 |

Four answerable misses: chênh lệch trình độ với chuẩn chức danh; vô hiệu hóa phiên đăng nhập; thẩm quyền chốt kết quả tự đánh giá; tải bằng cấp lên có tự động công nhận năng lực không. Negative false accepts: Employee account administration -> assessment-cycles; HR job recommendations -> roadmap; Admin Skill Gap formula -> competency-dashboard. These results do not demonstrate an authorization bypass, but are evidence of insufficient relevance and abstention. Do not present them as grounded answers.

## Before connecting Gemini

Improve synonym handling and conservative abstention without scoring unauthorized article content. Keep a separate held-out set to measure tuning. Re-review corpus export permissions and source metadata, add server-side provenance validation and no-answer path, and test with mocked provider. Proposed initial release gate on a reviewed evaluation set: zero unauthorized results, zero false accepts on role-denied and live-data questions, >=90% top-1 on answerable questions; not satisfied by this baseline. Real employee data remains out of scope. No semantic embedding is implemented in this milestone.
