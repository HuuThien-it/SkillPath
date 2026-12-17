# V3.6C.5 - Local Career Coach integration

`GET /api/ai/career/positions/{positionId}/coach` is Employee-only, JWT subject scoped, no-store and read-only. The controller computes one position analysis and learning plan, then reads active HR catalog recommendations in the same repeatable-read transaction. Existing `/courses` reuses the extracted catalog query; its contract is unchanged. The snapshot includes all required skills, learningPlan (including readiness and insights), courses and guidance. Guidance explains achieved skills, completion, next priority and catalog availability. It is deterministic, not a generative AI answer. No employee identifiers, position description, records or free text are sent to a provider; no database writes or automatic decisions.

C.6 can separately offer the existing V3.6B synthetic grounded demo, using only its two fixed questions with explicit consent and independent loading/error state. Do not attach snapshot, profile, course title or skill name to the external call. No new Gemini integration endpoint or provider configuration is introduced here.

Known limits: no prerequisite ordering, duration, enrollment history or hiring prediction. Coverage rounding can show 100% before all requirements are met; use readiness.status and levelCompletionPercent to distinguish this. H2 HTTP tests do not replace MySQL QA. The snapshot is a read-only view, not a promise that the catalog remains unchanged after the response.

Test: `mvn -Dtest=CareerCoachTest,CareerCoachHttpTest,CareerCourseHttpTest test` then `mvn test`.
