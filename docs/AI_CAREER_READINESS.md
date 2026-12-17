# V3.6C.2 — Career Readiness (development indicators)

`GET /api/ai/career/positions/{positionId}/readiness` requires an EMPLOYEE JWT. The authenticated subject determines the employee; no employee selector is accepted. Existing PositionService and CareerSkillInsights validate the active framework. Responses have Cache-Control: no-store. No writes, provider calls or personnel decisions.

- `insights.coveragePercent`: existing rounded percentage of requirements fully met; use exact `achieved/totalRequired` alongside it. Rounding can show 100 for 199/200 requirements; this does NOT imply all requirements are met.
- `requiredLevelUnits`: sum of required levels (1–5); `creditedLevelUnits`: sum of min(confirmed, required); `remainingLevelUnits`: sum of nonnegative skill gaps.
- `levelCompletionPercent`: floor(100 * credited / required), always below 100 until all requirements are met. Levels are ordinal; this is a transparent descriptive heuristic, not a validated measurement of productivity or learning effort. No excess skill compensates another gap.
- `status`: ALL_REQUIREMENTS_MET only when every required skill is achieved; NO_CONFIRMED_SKILLS when every required skill lacks a confirmed level; otherwise DEVELOPMENT_NEEDED. Zero is not proof of no knowledge.
- `methodVersion`: level-completion-v1. No hiring probability, recommendation to hire/fire/promote, or automatic decision. No arbitrary readiness thresholds.
- Invalid or missing position uses existing 400/404/409 handling; malformed framework fails closed with 409. Employee authorization and JWT session revocation are inherited from Spring Security.

Tests: 10 deterministic unit cases, 5 HTTP/JWT cases on isolated H2. No external Gemini calls. MySQL and browser QA remain separate.
