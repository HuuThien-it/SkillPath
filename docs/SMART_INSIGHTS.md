# V3.5.3B — Smart Insights

Deterministic, read-only rules, not an AI model or predictive scoring. A compact card on each existing role dashboard uses the dashboard's actual data, the existing training summary for all roles, and existing Talent Analytics for ADMIN/HR/MANAGER only. No new endpoint, schema, dependency, background job or write action.

- ADMIN: unassigned departments and locked account counts (locked is informational, not a recommendation to unlock).
- HR: pending HR decisions in the applied dashboard filters. Manager: pending direct-team decisions. Employee: own evidence requests, current active-position gaps and no saved roadmap.
- Training summary uses the existing server authorization and business-date overdue calculation. Manager confirms completions; HR/Admin monitor; Employee sees own assignments and progress. Overdue and other statuses may overlap and must not be added together.
- Analytics is intentionally full role scope, not the HR dashboard position/department filter. Current active position requirement pairs, current-date staffing >=100% and 0% allocations; no assumptions about leave, idle time or future workload. No individual identities from Analytics.
- Cards have source labels and deterministic priority (overdue, actions, gaps, information), first four shown with expansion. Links are filtered against the role's existing navigation; APIs retain their original security controls. No cached sensitive results beyond mounted component; session-token changes suppress cards; partial failure does not imply a clean state. Extra summary reads happen once per mount or explicit retry; no polling.

QA: run `node --test scripts/smart-insights.test.cjs` in frontend, then Angular production build. Verify all roles, counts versus source pages, HR filter labels, no unauthorized links/API calls, partial failures, expansion, 360px mobile, and Command Palette regression. The isolated QA backend from V3.5.2A is compatible.
