# V3.6D.3 — Skill shortage detection

GET `/api/talent-analytics/skill-shortages?departmentId=-1` (ADMIN, HR, MANAGER).
Uses the existing scoped report and D.2's validated aggregation. No new SQL, writes,
provider calls, employee-level rows, or database changes. Responses are no-store.

For each listed skill and required level with unmet requirements, `holderCountDeficit`
= max(0, demand - holders). Demand counts current-position requirement instances;
holders count in-scope employees with official levels at or above the threshold,
including people whose current position does not demand that skill. A positive
value signals an aggregate count deficit; zero does not erase existing gaps.
`HOLDER_COUNT_DEFICIT` and `GAP_WITHOUT_HOLDER_COUNT_DEFICIT` are descriptive signals.
Neither proves staffing availability, employee suitability, actual vacancies, or a
need to recruit. Never sum deficits across skills/levels as unique people.
Order: descending deficit, descending missing, skill ID ascending, required level
 descending. The source is D.2's at-most-20 priority groups, NOT the global top 20
by holder deficit. Unlisted unmet counts are preserved, and group counters apply
only to the listed groups. No framework means insufficient data, not poor skills.

Access follows current manager assignments and the selected department. Aggregates
are not anonymous; small cohorts and overlapping filters can reveal information.
Do not export them or send them to Gemini. Small-group privacy review and MySQL
verification remain D.6 work. No ranking of employees, automatic training,
reassignment, hiring, promotion or performance decisions.
