# MySQL query integration

Historical query-phase scope. The following write phase is now implemented: authenticated admin list/detail, transactional create/update/publish, public submissions, Angular login and write flows. See README.md and QuizWriteIntegrationTests for current behavior. Query-only disabled controls described below applied to the earlier phase.

Scope: map all five existing tables to entities and repositories, implement published survey list/detail/anonymous statistics GET APIs, and connect Angular to these APIs by default. No write or unauthenticated admin/personal-response API is added in this step.

- Query API: `/api/quizzes` (keyword, startDate, endDate, page, size), `/api/quizzes/{id}`, `/api/quizzes/{id}/statistics`.
- DTOs isolate JPA internals, password/identity fields and response details from public APIs.
- Only published surveys are visible. Statistics require active or ended status, using Asia/Taipei dates.
- List query fetches summaries in pages; questions and options are fetched for detail in explicit ordered queries. Count projections avoid N+1 list counts.
- Angular defaults to MySQL, makes no silent fallback to demo records, retains an explicitly separate local demo mode and isolated drafts. Server writes remain disabled until write APIs exist.
- Verify empty results, published visibility, literal keyword matching, dates, pagination, ordered detail, anonymous aggregate counts, invalid requests, server failure UI, direct routes and real MySQL browser reads. Temporary MySQL fixtures are removed after testing.
