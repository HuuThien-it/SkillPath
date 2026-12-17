# V3.6C.3 — Personalized Learning Plan

`GET /api/ai/career/positions/{positionId}/learning-plan` is an Employee-only, no-store, read-only endpoint. Identity is the authenticated JWT subject; a supplied employeeId cannot change the scope. PositionService supplies the same confirmed skills and active framework used by context, insights and readiness. Empty frameworks and invalid/inconsistent analysis fail closed.

`learning-plan-v1` returns readiness, ranked `skillPlans` and `totalMilestones`. Only outstanding skills appear, ordered by decreasing gap, decreasing required level, then increasing skill ID. Milestones enumerate the missing levels in ascending order; each has generic action codes REVIEW_REQUIREMENTS, PRACTICE, PREPARE_EVIDENCE, REQUEST_REVIEW. BASELINE_REVIEW means no confirmed skill, not no ability; review existing experience and evidence before selecting training. LEVEL_UP means an existing confirmed level needs development. A fully achieved framework returns an empty proposal. Maximum 200 skills and 1000 milestones follow the existing framework limit.

The plan is advisory, not a new career roadmap, enrollment, assessment decision, or a mandatory sequence of approvals. It does not infer course prerequisites, durations, promotion eligibility, or guarantee proficiency after completing a task. Course catalog matching is deferred. No provider calls, outbound employee data, database writes, new schema or dependencies. Existing roadmap progress and approval processes remain authoritative.

Tests: 8 pure logic methods, 5 HTTP/JWT/H2 methods with Gemini mocked and verified unused. HTTP fixtures are synthetic. Full Maven regression is required on the actual worktree before checkpointing.
