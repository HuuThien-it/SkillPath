# V3.6C.0 — Local career context

Baseline: `3be95d19f38e152fba49f75707a51d1f26330dcc`.

`GET /api/ai/career/positions/{positionId}/context` requires EMPLOYEE JWT. The authenticated subject alone is passed to the existing `PositionService.analyze`; client employee IDs are not used. The response contains position ID/name, confirmed skill gaps, achieved/outstanding counts, and the existing coveragePercent (rounded percentage of requirements fully achieved, not a hiring probability). No account identity or position description is returned. Successful responses use Cache-Control: no-store. Non-positive IDs return 400; inactive/missing positions return 404; an empty framework returns 409. Existing account session validation applies. No new write endpoint, persistence, migration, provider call or dependency. A zero confirmed level means no confirmed skill row, not a measurement of actual competence.

The nine HTTP test methods use real JWT authentication, existing PositionService, an isolated H2 fixture and a mocked Gemini bean. JDBC-managed position tables are constructed only inside the test database. H2 is not proof of MySQL integration. No automated personnel decisions or export of employee data to an external model is allowed in this stage. Frontend is unchanged. Run `mvn "-Dtest=CareerContextHttpTest" test`, followed by `mvn test`.
