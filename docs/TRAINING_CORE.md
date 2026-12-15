> **V3.4.2A:** Quy trình tiến độ tự khai và HR xác nhận trong tài liệu lịch sử này đã được thay thế bằng learning tasks và Manager review. Xem [TRAINING_LEARNING_PATH.md](TRAINING_LEARNING_PATH.md) cho contract mới. Kết quả QA V3.4.1 không phải kết quả QA V3.4.2A.

# V3.4.1 — Training Core

Status: implementation candidate, not yet accepted. Baseline `6c07d93b159e163a3839fda7ac4dd10e9b6e82be` (PR #19).

## Scope

Reuse `skill_courses`; HR assigns an active existing course to an active Employee, with optional due date and note. Employee starts learning and changes integer progress, explicitly submits at 100%. HR confirms completion, returns for correction, or cancels a nonterminal enrollment. Manager reads current scope. ADMIN reads aggregates only. Training history is append-only. The old course catalog, suggestions, HR training-needs report, Skill Gap, Roadmap, Matching and the approved dashboards are untouched. New `/training` page uses the existing shell and role-adapted content.

## State machine

| Action | Actor | From | To | Rule |
|---|---|---|---|---|
| ASSIGN | HR | new | ASSIGNED | Active account, course; due date >= Vietnam business date if supplied |
| PROGRESS | Owner | ASSIGNED / IN_PROGRESS | IN_PROGRESS | Integer 0..100, corrections allowed; identical progress in IN_PROGRESS is a no-op |
| SUBMIT | Owner | IN_PROGRESS | PENDING_COMPLETION | Persisted progress must be 100 |
| CONFIRM | HR | PENDING_COMPLETION | COMPLETED | Does not change official skills |
| RETURN | HR | PENDING_COMPLETION | IN_PROGRESS | Reason required, progress remains 100 and may be corrected |
| CANCEL | HR | nonterminal | CANCELLED | Reason required, previous progress preserved |

Terminal states are immutable. Overdue is derived from `due_on < LocalDate.now(Asia/Ho_Chi_Minh)` and nonterminal state. HR may cancel a locked employee's enrollment; other mutations require active employee. Deactivation of a catalog course blocks new enrollment, not ongoing enrollment. Snapshot fields capture course title, skill ID/name, target level and HTTPS resource URL at assignment. No automatic skill promotion or Roadmap mutation. Employee can open the existing `/my-skills` and `/evidence` workflow independently; no formal enrollment reference added yet.

## Data and concurrency

Migration 31 adds `training_enrollments` and `training_history`; migrations 01–30 untouched. Generated `active_slot` gives a unique (employee, course, 1) among nonterminal rows and NULL for terminal rows; repeat training after a terminal row is allowed. Mutation transactions lock actor/employee rows in ascending ID order, then course or enrollment, and check current role/active status. Course writes serialize with assignment on the course row. Version increments on successful transitions; stale version returns 409. History inserts share the transaction. Account/session authentication uses existing security; do not store secrets. The new tables require the grants in migration 31. For isolated schemas, adapt the final two grants to the selected QA schema and QA application account; do not run the default grants against an unrelated schema. No automatic migration runner is added.

## HTTP API

All paths start `/api/training`. Authentication is required; role checked by method security and active account lookup. Manager scope is checked by `manager_employee_scope`. Outside ownership/scope: 404 for history or individual mutation, role denial: 403. List and summaries filter by authorized role on backend.

| Method/path | Role | Input |
|---|---|---|
| GET /summary | All four | Aggregate of authorized scope, independent of list filters |
| GET /enrollments | HR, MANAGER, EMPLOYEE | q <=120, status optional, page 0..10000, size 1..50 |
| GET /enrollments/{id}/history | HR, MANAGER, EMPLOYEE | page 0..10000, fixed size 50, newest first |
| GET /options/employees | HR | q <=120, max 50 active employee results |
| GET /options/courses | HR | q <=120, max 50 active course results |
| POST /enrollments | HR | employeeId, courseId, optional dueOn (ISO date), optional reason <=500; returns 201 |
| PUT /enrollments/{id}/progress | Owner | version, progress 0..100 |
| POST /enrollments/{id}/submit | Owner | version, optional reason |
| POST /enrollments/{id}/confirm | HR | version, optional reason |
| POST /enrollments/{id}/return | HR | version, reason required |
| POST /enrollments/{id}/cancel | HR | version, reason required |

List response: `{items,total,page,size}`. Enrollment DTO includes snapshot fields, employee name, progress/status/version, dates and overdue. Summary includes total, assigned, inProgress, pendingCompletion, completed, cancelled, overdue. Completion rate = completed/(total-cancelled), undefined if denominator 0. A duplicate active enrollment or invalid lifecycle/version returns 409; invalid values or missing mandatory reasons return 400.

## Verification required before merge

1. Maven compile + TrainingPolicyTest, Angular production build.
2. Fresh and upgrade migration QA on an isolated MySQL 8 schema (do not reset existing DB). Check FK/check/unique constraints and history grants.
3. HTTP and browser: HR assign, duplicate 409, Employee update 100, submit, HR return with reason, resubmit, HR confirm, terminal mutation 409, repeat training permitted. Confirm official employee_skills unchanged.
4. Other Employee access 404; wrong-role mutation 403; Manager list/history only current scope, reassignment loses access; ADMIN list 403 and summary works. Locked employee assignment/progress blocked; HR cancel remains possible.
5. Two concurrent assignments and concurrent writes with same version: one success and one conflict; confirm/cancel race; course deactivation/assignment race. Use actual MySQL, not H2 as substitute for MySQL semantics.
6. Full Maven regression, Angular build, responsive local browser (1920/1440/1024/768/360), old course catalog and dashboard navigation. No production email or messaging changes.

## Deferred to V3.4.2 / V3.4.3

Employee enrollment requests, Manager recommendations, HR approval workflow for requests, programs, Work Center, outbox/RabbitMQ training events, deadline reminders, formal skill-proposal enrollment reference, advanced training recommendation/reporting and batch assignment. This is a product extension, not a claim of new SRS verification.
