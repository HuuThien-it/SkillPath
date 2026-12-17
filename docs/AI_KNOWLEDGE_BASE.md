# V3.6B.1 — Local knowledge base foundation

Baseline: `1f756e66a3e8277b77954979aa0629c5085e75c0`.

The UTF-8 TSV resource `backend/src/main/resources/ai/knowledge/skillpath-kb-v1.tsv` contains ten curated Vietnamese summaries of documented SkillPath workflows. Each has a stable ID, title, role allowlist, source path, source section and bounded text. Provenance is pinned to the baseline in `KnowledgeBase.SOURCE_COMMIT`. These are draft demo summaries, not approved exports or an authoritative replacement for current business rules. Review each source and role scope before enabling retrieval or provider export.

The plain Java loader validates schema, resource size, text lengths, IDs, roles, source allowlist and uniqueness; returns immutable, role-filtered records. Unknown roles receive nothing. Future callers must derive role from authenticated JWT, not client input. No Spring bean, endpoint, database, uploads, external fetch or Gemini calls are added. Existing Copilot behavior is unchanged. Do not send the source repository or employee data to Gemini.

QA: `mvn -Dtest=KnowledgeBaseTest test`, then `mvn test`. The corpus remains local. Next steps: deterministic retrieval with relevance and no-match tests; provenance verification; grounded generation only after export review; server-owned citations and negative tests. No embedding or vector database yet.
