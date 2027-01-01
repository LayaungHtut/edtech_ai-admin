# API & Cross-App Contracts Specification

## 1. Conventions

- **Validation**: All request bodies, query params, and form payloads are validated with **Zod**.
- **Error Envelope**:
  ```json
  {
    "error": {
      "code": "FORBIDDEN",
      "message": "You do not have permission to perform this action.",
      "correlationId": "uuid",
      "details": {}
    }
  }
  ```
- **Pagination Envelope**:
  ```json
  {
    "data": [],
    "pagination": {
      "page": 1,
      "pageSize": 25,
      "total": 142,
      "totalPages": 6
    }
  }
  ```
- **Correlation ID**: Generated in `hooks.server.ts` (`x-correlation-id` header) and attached to all logs, audit records, AI usage logs, and error envelopes.

---

## 2. Admin API Endpoints

| Endpoint | Methods | Required Permission | Purpose |
| --- | --- | --- | --- |
| `/api/auth/handoff` | `POST` | Authenticated | Issue 60s single-use cross-app SSO handoff token |
| `/api/users` | `GET`, `POST` | `users.read` / `users.write` | Search, filter, sort, paginate, and create users |
| `/api/users/[id]` | `GET`, `PATCH` | `users.read` / `users.write` | Inspect profile/activity/sessions; update status/roles |
| `/api/curriculum/graph` | `GET` | `curriculum.read` | Return Cytoscape.js nodes & edges for a curriculum/subject |
| `/api/curriculum/relationships` | `POST`, `DELETE` | `curriculum.write` | Create (with DAG cycle check) or remove concept relationships |
| `/institutions?/update` | `POST` (Form Action) | `institutions.write` | Edit school/institution metadata and status with audit trail |
| `/classrooms` | `GET`, `POST` (Form Actions) | `classrooms.read` / `classrooms.write` | Create/edit classes (School, Grade, Subject) and assign/remove Teachers and Students |
| `/api/media/sign`, `/api/media` | `POST`, `DELETE` | **403 Forbidden (Admin)** | Locked down in Admin — only Teachers own lecture media uploads |
| `/content`, `/imports` | `POST` | **403 Forbidden (Admin)** | Read-only audit views in Admin — lecture uploads & authoring are Teacher-only |
| `/api/ai/providers/[id]/health` | `POST` | `ai.manage` | Run live server-side health check against OpenRouter/Groq |
| `/api/analytics/export` | `GET` | `analytics.export` | Stream permission-checked, filter-scoped CSV report |
| `/api/audit-logs` | `GET` | `audit.read` | Paginated, filterable read-only audit log explorer |
| `/reasoning?/saveChapterConfig` | `POST` (Form Action) | `chapter_config.write` | Create/update canonical chapter Foundation ↔ Maze assessment mappings |
| `/reasoning?/createModel` | `POST` (Form Action) | `reasoning_model.write` | Create a new draft reasoning model container + v1 draft version |
| `/reasoning?/upsertDraftNode` | `POST` (Form Action) | `reasoning_model.write` | Create/edit a node in a `draft` model version (published versions are immutable) |
| `/reasoning?/reviewProposal` | `POST` (Form Action) | `reasoning_global.approve` | Atomically approve (publish new version + enqueue rechecks), reject, request revision, or mark no change |

---

## 3. Cross-App Read/Write Boundaries (Teacher & Student Apps)

| Domain | Admin App | Teacher App | Student App |
| --- | --- | --- | --- |
| `roles`, `permissions`, `platform_settings`, `ai_provider_configs` | Read/Write | Read-only (effective settings) | Read-only (effective settings) |
| `curricula`, `subjects`, `academic_levels`, `chapters`, `topics`, `concepts`, `concept_relationships` | Read/Write/Publish | Read-only (`status = 'published'`) | Read-only (`status = 'published'`) |
| `institutions`, `classrooms`, `classroom_memberships` | Full Read/Write (create/edit schools & classes, assign teachers & students) | Read assigned schools & classrooms | Read enrolled classrooms |
| `teaching_materials`, `concept_explanations` | **Read-only audit** (`403` on Admin create/upload/publish) | **Exclusive Read/Write/Publish** for assigned classrooms | Read-only (`status = 'published'` in enrolled classes) |
| `document_imports`, `media_assets` (lecture uploads) | **Read-only audit** (`403` on Admin upload) | **Exclusive Upload & Authoring** for assigned classrooms | Read-only (published media only) |
| `mastery_records`, `mistake_records`, `practice_sessions`, `retention_schedules` | Read-only (Analytics) | Read (own students) | Read/Write (own records via deterministic server logic) |
| `chapter_assessment_configs` | Read/Write/Publish (global & classroom) | Read published + Write classroom-scoped overrides (within platform policy) | Read-only (`publication_status = 'published'`) |
| `assessment_question_revisions` | Read/Create immutable snapshots | Create immutable snapshots for own questions; Read published | Never expose answer keys/solutions while attempt `in_progress` |
| `source_documents`, `source_locators` | Read/Write/Verify | Upload & propose unverified sources/locators (never auto-published) | Read verified source citations only (no raw uploads) |
| `reasoning_models`, `reasoning_model_versions`, `reasoning_node_revisions`, `reasoning_node_relationships` | Read/Write drafts + Atomic Publish via proposal governance | Read published global models; draft/review classroom-scoped models only (NEVER approve/publish global) | Read-only (`status = 'published'`) |
| `question_classification_reports`, `classification_node_links` | Read/Inspect + Flag `is_outdated` on publish | Create AI/manual classification reports & reverse links for own questions | Read-only (published educational explanations only, never unreleased keys) |
| `reasoning_model_proposals`, `classification_recheck_queue` | Review/Approve/Reject global proposals + Enqueue & monitor rechecks | Create proposals (`pending`); resolve rechecks for own questions (NEVER approve global) | No access |
| `audit_logs` | Append + Read | Append only | Append only |
