# V3.6E — AI release security review and acceptance

Baseline: `bb3d0b1de6f1cc524ea36bc8c956325b869ec413` (merged PR #26).

## Scope and threat model

- Free-form chat is opt-in and disabled by default (`SKILLPATH_AI_CHAT_ENABLED=false`). For a demonstration using an external provider, use only public or synthetic educational input. Disable the external provider entirely for private-data use. No employee data, internal documents, credentials or private source code may be supplied to free-form chat. Consent and regex screening cannot prove that arbitrary text is safe for export.
- The chat guard rejects format controls and unpaired surrogates, and checks raw and NFKC-normalized text for existing sensitive patterns, including history. Allowed text is not rewritten. This is defense in depth, not a general PII detector or proof against prompt injection. Some legitimate formatting is intentionally rejected.
- Grounded demonstration exports fixed synthetic examples only. Local knowledge lookup returns role-scoped references rather than verified generated answers. The FAQ gate is conservative. Provider output may be incorrect even when syntax validation succeeds.
- Career Coach and Talent Intelligence are deterministic, local, role-scoped and read-only; no automated hiring, evaluation, approval or assignment decisions. Small-group statistics are not anonymous; access must remain restricted. Avoid displaying real employee records during a public demonstration.
- Provider disablement, bounded history, timeout, concurrency and error handling are covered by existing controls and tests; they do not establish production load capacity or comprehensive security.

## Baseline evidence (17 December 2026, local author QA)

| Item | Result |
|---|---|
| Backend regression | 332 passed, 3 skipped, 0 failed |
| Frontend regression | 77 passed |
| Total automated tests passed | 409 |
| Talent Intelligence browser QA | 15/15 author-confirmed |
| Production build | passed; three existing CSS budget warnings |
| Production npm audit | 0 reported vulnerabilities at time of check |
| PR #26 GitHub Actions | success |

Retrieval evaluation: development Top1 and Recall@3 30/30, false accepts 0/10; held-out Top1 and Recall@3 14/14, false accepts 5/10, forbidden results 0 in this sample. These small, curated sets are not estimates of general accuracy. The FAQ gate accepts 18/30 development and 6/14 held-out supported questions, abstains on 10/10 unsupported in each set; the gate was tuned using both sets, so these are not independent validation results. Do not claim zero hallucinations, perfect retrieval or anonymity.

## Release gate — pending on E branch

1. Run `mvn test` (expected 336 passed, 3 skipped, if no other changes); check all new Unicode guard tests and existing HTTP security tests.
2. Run frontend logic tests, production build, `npm audit --omit=dev`; do not force-update dependencies. Review warnings.
3. Verify source diff limited to the chat policy, new tests and this document. Review staged content before commit; do not commit secrets, local config or logs. CI must pass before merge.
4. For demo: verify provider-off Career Coach/Talent Intelligence; if external chat is explicitly enabled, use public/synthetic prompts only, verify rejection before provider request using tests. Do not expose real personal data.

Remaining limitations: three optional infrastructure tests skipped (MySQL channel delivery, Rabbit transport, MySQL assignment search); no new live-provider, load, deployment penetration or comprehensive privacy test in this patch. Small-group inference, retrieval false accepts and arbitrary-text disclosure are not solved by Unicode screening. Restrict external-provider use as above; any broader use requires separate review. Record actual E results only after execution.
