# V3.6D.6 — Talent Intelligence integration and privacy review

Baseline main: `a28dc4382ac7796b5989ebc6e8be4029a7bd723e`. D.0–D.5 retained.

Six real HTTP/JWT tests use an isolated synthetic H2 fixture. Four endpoints are exercised together: team-intelligence, competency-gaps, skill-shortages, training-needs. Checks include authorization, department options and filter isolation, consistency on unchanged fixtures, transfer/revocation, no-store and selected business table immutability, current course catalog and singleton disclosure. These are not live MySQL or external-provider tests. The test config disables AI, messaging and seeding; it does not establish network-level egress isolation. Separate HTTP calls need not be one snapshot in production.

Privacy decision: retain existing authorized role-scoped reporting. Aggregates for small groups, including singleton groups, can disclose individual competency facts by inference. No anonymity or differential privacy claim; no public or employee report access; no export feature added. Use only within authorized internal business scope. Do not distribute identifiable small-group reports. Suppression, complementary suppression and differencing controls would require a separately agreed reporting policy across both legacy and new endpoints; this patch does not implement them. A test explicitly documents the singleton behavior and denies the same department to an out-of-scope manager. UI already states small groups are not anonymous.

Browser QA: author reported 15/15 PASS for D.5, including MySQL data and role checks. Record separately from automated tests. Final regression and production dependency audit still required. No personnel ranking, automatic assignment, external AI calls or business schema changes introduced by D.6.

Run `mvn -Dtest=TalentIntelligenceIntegrationTest test` then full regression and frontend build/audit. Three legacy integration tests have been skipped in prior runs; report them separately. Preserve warnings and retrieval heldout false accepts in the evaluation chapter.
