# V3.4.2B — Training Notifications & Work Center

Requires migrations 31 and 32 before starting the new backend. No migration 33.
Training events are inserted transactionally via NotificationOutbox.workflow when broker mode is enabled. The event key includes kind, enrollment ID, committed version and recipient ID. Failed transitions and duplicate/stale requests do not create events.

- Assignment: Employee; current Manager also notified if assigned by HR.
- Submission of task: current Manager and active HR.
- Manager task review: Employee and HR (accepted or returned).
- Completion request: current Manager. Completion confirmation: Employee and HR.
- Return: Employee and HR. Cancellation: Employee, current Manager, and HR if cancelled by Manager.

Outbox events contain IDs, not evidence/result content. Manager visibility and delivery recheck current scope; assignment/review/completion actionable events also recheck relevant current state at delivery. HR recipients are all active HR as in the existing workflow. Work Center derives one current item per open enrollment for each applicable role, independent of notification read status or broker mode. Employee sees ACTION for remaining/returned tasks or completion submission, FOLLOW_UP while waiting; Manager sees ACTION for submitted tasks/completion requests, FOLLOW_UP otherwise; HR sees FOLLOW_UP. Terminal enrollments leave the training work queue. No reminders or automatic notification backfill on Manager reassignment in this release; new Manager can see live Work Center immediately. Email remains subject to existing channel flags and allowlist. Demo emails must not be sent.

Notification and Work Center links use /training?enrollmentId=ID with a role-scoped GET /api/training/enrollments/{id} (404 outside scope, ADMIN forbidden). Existing APIs remain unchanged. Official competencies are not changed by training.

Evidence status: source patch prepared, Maven/Angular, MySQL broker and browser runtime verification pending. Existing historical V3.4.2A HTTP 33/33 is not a V3.4.2B regression result.
