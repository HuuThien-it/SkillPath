# V3.5.2A Visual Intelligence

Read-only frontend enhancement. No database migration, backend API, authorization or messaging changes.

- Employee dashboard: Galaxy + radar for current and saved target position frameworks; current position first, deduplicate targets by ID. HR/Manager employee profile: same component using authorized profile response only. Admin receives aggregate analytics only.
- Galaxy links employee to requirements of selected position; color indicates official level meets required level, not performance ratings or project eligibility. All required skills available via eight-per-page pagination, sorted by level shortfall. Radar uses the same page and 0–5 scale; one or two skills use bars instead. No fabricated project or course edges. Existing Skill Gap link on Employee view.
- Talent Analytics: clicking a donut slice or legend exposes department-level counts and ratios for that slice in the current authorized cohort; clicking department loads its existing filter. No individual drill-down from aggregate Admin analytics. Existing date filter only affects assigned training cohort. Empty denominators are not 0%.
- Keyboard selection, text equivalents, reduced-motion preference, no new npm dependencies. No full graph zoom or force-directed layout in this phase.

## QA to run on Windows
Build Angular, check Employee current/target/no framework, >8 skills and <3 skills; compare official levels with existing Skill Gap. Check HR/Manager scoped profile and Admin aggregate only. Check donut clicks, keyboard selection, all three denominators, department filter, empty results, mobile 360px. Recheck Excel export and existing dashboards. No main DB writes required.
