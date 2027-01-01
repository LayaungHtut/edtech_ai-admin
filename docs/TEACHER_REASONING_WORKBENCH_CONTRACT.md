# Teacher & Student Integration Contract: Chapter Learning Flow & Mathematical Reasoning Workbench

**Canonical Owner:** `D:\Education_AI\edtech_ai_admin`  
**Shared Database:** Neon PostgreSQL (single shared database across Admin, Teacher, and Student)  
**Contract Version:** `2027-01-01 / Migration 0002`

> Teacher (`edtech_ai_teacher`) and Student (`edtech_ai_student`) MUST implement against these exact canonical tables, columns, enum literals, constraints, and governance rules without inventing parallel tables or running conflicting migrations.

---

## 1. Migration Identifiers & Application Status

| Migration Tag | File | Scope | Status |
| --- | --- | --- | --- |
| `0000_curly_red_skull` | `drizzle/0000_curly_red_skull.sql` | Initial 54-table canonical schema | Generated |
| `0001_nervous_tigra` | `drizzle/0001_nervous_tigra.sql` | User `must_change_password`, `approved_at`, `approved_by`, `rejection_reason` | Generated |
| `0002_chapter_learning_and_reasoning_workbench` | `drizzle/0002_chapter_learning_and_reasoning_workbench.sql` | Chapter Foundation/Maze configs, question revisions, source traceability, mathematical reasoning models, classification reports, proposals, recheck queue | **PREPARED — NOT APPLIED TO PRODUCTION** (apply to approved staging via `npm run db:migrate` from Admin only) |

---

## 2. Canonical Enum Literals (Exact PostgreSQL Names & Values)

| PostgreSQL Enum | Exact Values |
| --- | --- |
| `feedback_release_policy` | `'after_submission'`, `'after_grading'`, `'after_due_date'`, `'never_keys'` |
| `foundation_change_policy` | `'preserve_existing_passes'`, `'invalidate_on_version_bump'`, `'reevaluate_on_threshold_increase'` |
| `classroom_transfer_policy` | `'portable_same_curriculum'`, `'reverify_target_classroom'` |
| `source_extraction_state` | `'uploaded'`, `'extracting'`, `'extracted'`, `'failed'` |
| `source_review_state` | `'unreviewed'`, `'in_review'`, `'verified'`, `'rejected'` |
| `source_locator_item_type` | `'definition'`, `'theorem'`, `'example'`, `'exercise'`, `'worked_solution'`, `'teacher_extension'` |
| `source_provenance_origin` | `'extracted'`, `'human_verified'`, `'teacher_authored'` |
| `reasoning_model_scope` | `'global'`, `'classroom'` |
| `reasoning_model_version_status` | `'draft'`, `'published'`, `'archived'` |
| `reasoning_node_kind` | `'principle'`, `'method'`, `'condition'`, `'constraint'`, `'strategy'` |
| `reasoning_node_review_state` | `'draft'`, `'proposed'`, `'approved'`, `'rejected'`, `'superseded'` |
| `reasoning_edge_type` | `'derived_from'`, `'requires'`, `'tested_by'`, `'applies_with'`, `'refines'`, `'contrasts_with'` |
| `classification_coverage` | `'represented'`, `'partly_represented'`, `'insufficient_information'` |
| `classification_origin` | `'ai_generated'`, `'manually_verified'`, `'human_authored'` |
| `proposal_change_type` | `'no_change'`, `'add_node'`, `'revise_node'`, `'link_nodes'`, `'merge_nodes'`, `'retire_node'`, `'add_terminal_path'` |
| `proposal_status` | `'pending'`, `'approved'`, `'rejected'`, `'revision_requested'`, `'no_change_needed'`, `'stale_conflict'` |
| `recheck_reason` | `'direct_node_change'`, `'dependent_path_change'`, `'new_branch_candidate'`, `'model_regression'` |
| `recheck_status` | `'pending'`, `'in_progress'`, `'completed'`, `'dismissed'` |

---

## 3. Chapter Foundation → Pass → Maze Mapping Contract

### Existing Columns Added (Non-Destructive)
- `assessments.version` (`integer NOT NULL DEFAULT 1`)
- `assessment_questions.version` (`integer NOT NULL DEFAULT 1`)
- `assessment_attempts.assessment_version` (`integer NOT NULL DEFAULT 1`)
- `assessment_attempts.question_snapshot_json` (`jsonb NULL`)

### `assessment_question_revisions`
Immutable snapshot of every published question & answer key so historical attempts and classifications remain explainable:
- `id` (`uuid PK`), `question_id` (`uuid FK -> assessment_questions.id CASCADE`), `revision_number` (`integer NOT NULL`), `question_type` (`question_type NOT NULL`), `prompt_markdown` (`text NOT NULL`), `solution_markdown` (`text NULL`), `options_snapshot_json` (`jsonb NOT NULL DEFAULT '[]'`), `source_locator_id` (`uuid NULL`), `change_rationale` (`text NULL`), `created_by` (`uuid FK -> users.id SET NULL`), `created_at` (`timestamptz NOT NULL`).
- Unique: `(question_id, revision_number)`.

### `chapter_assessment_configs`
Explicit canonical link between a chapter, its Foundation assessment/version, and its Maze assessment/version. **Never infer Foundation or Maze from assessment titles, difficulty, or `practice_check`.**
- `id` (`uuid PK`)
- `chapter_id` (`uuid FK -> chapters.id CASCADE`)
- `curriculum_id` (`uuid NULL FK -> curricula.id SET NULL`)
- `classroom_id` (`uuid NULL FK -> classrooms.id CASCADE` — `NULL` = canonical curriculum default; non-null = classroom-scoped config)
- `foundation_assessment_id` (`uuid FK -> assessments.id RESTRICT`)
- `foundation_assessment_version` (`integer NOT NULL DEFAULT 1`)
- `maze_assessment_id` (`uuid FK -> assessments.id RESTRICT`)
- `maze_assessment_version` (`integer NOT NULL DEFAULT 1`)
- `pass_threshold_pct` (`numeric(5,2) NULL` — if `NULL`, inherits `assessments.pass_threshold_pct`, then `platform_settings['assessment.foundation_pass_threshold_pct'].value`)
- `max_foundation_attempts` (`integer NULL`)
- `retry_cooldown_minutes` (`integer NOT NULL DEFAULT 0`)
- `available_from`, `available_until` (`timestamptz NULL`)
- `feedback_release_policy` (`feedback_release_policy NOT NULL DEFAULT 'after_submission'`)
- `foundation_change_policy` (`foundation_change_policy NOT NULL DEFAULT 'preserve_existing_passes'`)
- `classroom_transfer_policy` (`classroom_transfer_policy NOT NULL DEFAULT 'reverify_target_classroom'`)
- `publication_status` (`lifecycle_status NOT NULL DEFAULT 'draft'`)
- `version` (`integer NOT NULL DEFAULT 1`), `published_at`, `published_by`, `created_by`, `created_at`, `updated_at`.
- Unique: `(chapter_id, classroom_id)`.

### Versioned Eligibility Rules (Enforced Server-Side in Student & Teacher)
Reference implementation: `src/lib/server/reasoning/eligibility.ts` (`evaluateMazeEligibility`, `evaluateFeedbackRelease`).
1. Student identity MUST come from a validated database-backed session (`sessions`).
2. Enrollment in the classroom/curriculum scope MUST be active; config `publication_status` MUST be `'published'`; current UTC time MUST fall within `[available_from, available_until]`; assignment MUST NOT be `'closed'` or `'scheduled'`.
3. Qualifying attempt MUST belong to that student, target the configured `foundation_assessment_id`, be finalized (`status IN ('submitted', 'graded')`), and be server-scored (`score_pct IS NOT NULL`). `in_progress`, `abandoned`, unrelated, or other students' attempts NEVER qualify.
4. **Version / Threshold Changes**:
   - `preserve_existing_passes`: earlier version passes remain valid if they passed the threshold active when attempted.
   - `invalidate_on_version_bump`: requires `attempt.assessment_version === config.foundation_assessment_version`.
   - `reevaluate_on_threshold_increase`: requires `attempt.score_pct >= currentEffectiveThreshold`.
5. **Classroom Transfers**:
   - `portable_same_curriculum`: valid if curriculum matches.
   - `reverify_target_classroom`: qualifying attempt must belong to the student's current classroom scope.
6. **Feedback & Answer-Key Protection**: Active (`in_progress`) and `abandoned` attempts MUST NEVER receive answer keys or `solution_markdown`.
7. **Access Only**: Passing Foundation unlocks Maze; it is **not** a mastery score or retention schedule mutation.

---

## 4. Canonical Source Traceability Contract

### `source_documents`
Reuses `document_imports` and `media_assets` where applicable. Unknown `edition`, `publisher`, or `isbn` MUST remain `NULL` (never fabricated). Uploading a source NEVER auto-publishes lessons, questions, or model nodes.
- Columns: `id`, `source_code`, `revision` (`default 1`), `document_import_id`, `media_asset_id`, `storage_reference`, `sha256_checksum`, `original_filename`, `title`, `edition`, `publisher`, `isbn`, `metadata_verified` (`default false`), `page_count`, `extraction_state`, `review_state`, `institution_id`, `classroom_id`, `uploaded_by`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
- Unique: `(source_code, revision)`.

### `source_locators`
- Columns: `id`, `source_document_id` (`FK -> source_documents.id CASCADE`), `source_revision`, `pdf_page_index` (1-based `integer`), `printed_page_label`, `chapter_label`, `section_label`, `item_type`, `exercise_label`, `question_label`, `subquestion_label`, `extracted_excerpt`, `corrected_excerpt`, `provenance_origin`, `verified_by`, `verified_at`, `created_at`.

---

## 5. Canonical Mathematical Model Contract

- **`reasoning_models`**: `id`, `code` (unique), `title`, `description`, `scope` (`global` | `classroom`), `curriculum_id`, `subject_id`, `classroom_id`, `current_published_version_id`, `created_by`, `created_at`, `updated_at`.
- **`reasoning_model_versions`**: `id`, `model_id`, `version_number` (unique per model), `parent_version_id`, `status` (`draft` | `published` | `archived`), `change_summary`, `published_by`, `published_at`, `created_by`, `created_at`.
- **`reasoning_node_revisions`** (common node template):
  - `id` (immutable revision UUID), `stable_node_id` (e.g. `COUNT-PRINCIPLE-MULTIPLICATION`), `model_version_id`, `revision_label`, `title`, `kind` (`principle` | `method` | `condition` | `constraint` | `strategy`), `definition`, `applies_when_json` (`string[]`), `does_not_apply_when_json` (`string[]`), `recognition_prompt` (`text NULL`), `choices_json` (`Array<{ choiceId, label, requiredEvidence, targetStableNodeId, isTerminal }>`), `allows_terminal_classification` (`boolean`), `source_refs_json` (`Array<{ sourceLocatorId, evidenceRole }>`), `review_state`, `change_reason`, `reviewed_by`, `reviewed_at`, `created_by`, `created_at`.
  - Unique: `(model_version_id, stable_node_id)`.
- **`reasoning_node_relationships`**: `id`, `model_version_id`, `source_stable_node_id`, `target_stable_node_id`, `relationship_type`, `notes`, `created_at`. Unique: `(model_version_id, source_stable_node_id, target_stable_node_id, relationship_type)`.

**Design Invariants**:
- Semantic kinds are NOT mandatory sequential display layers.
- A question may apply multiple nodes OR terminate directly at a first principle (e.g., `COUNT-PRINCIPLE-MULTIPLICATION` with `allows_terminal_classification = true`).
- Do NOT create a node for every exercise; nodes represent reusable mathematical structure.

---

## 6. Classification Reports, Proposals, Approval & Recheck Behavior

- **`question_classification_reports`**: Tied to exact `question_revision_id` and `model_version_id`. Stores `origin`, `ai_provider`, `ai_model_id`, `ai_usage_log_id`, `extracted_conditions_json`, `applied_nodes_json`, `decision_path_json`, `worked_check_markdown`, `coverage_status`, `coverage_explanation`, `identified_gaps_json`, `is_outdated`, `outdated_reason`, `outdated_since_version_id`, `review_state`, `reviewed_by`, `reviewed_at`, `reviewer_comment`.
- **`classification_node_links`**: Composite PK `(report_id, node_revision_id)` with `stable_node_id`, `source_locator_id`, `justification` — provides canonical reverse lookup from any node to all associated questions.
- **`reasoning_model_proposals`**: `id`, `model_id`, `base_model_version_id`, `source_report_id`, `scope`, `classroom_id`, `change_type`, `proposed_changes_json`, `mathematical_rationale`, `supporting_source_locator_id`, `impact_summary_json`, `status`, `proposed_by`, `reviewed_by`, `reviewed_at`, `reviewer_comment`, `published_version_id`.
- **State Transitions**:
  - `pending → approved` (Admin atomic transaction publishes new `reasoning_model_versions`, updates `current_published_version_id` via CAS check on `base_model_version_id`, preserves all history, marks affected reports `is_outdated = true`, populates `classification_recheck_queue`, logs to `audit_logs`).
  - `pending → stale_conflict` (automatically triggered if `base_model_version_id !== model.current_published_version_id`).
  - `pending → rejected | revision_requested | no_change_needed` (preserves proposal and reviewer comment; published model untouched).
- **`classification_recheck_queue`**: Automatically populated on publish with `recheck_reason` (`direct_node_change`, `dependent_path_change`, `new_branch_candidate`, `model_regression`).

---

## 7. Scoped Permissions Matrix

| Permission Code | Super Admin | Platform Admin | Curriculum Manager | Support Admin | Teacher | Student |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `chapter_config.read` | Yes | Yes | Yes | Yes | Read published | Read published |
| `chapter_config.write` | Yes | Yes | Yes | No | Classroom-scoped only | No |
| `reasoning_model.read` | Yes | Yes | Yes | Yes | Yes | Published only |
| `reasoning_proposal.create` | Yes | Yes | Yes | No | Yes | No |
| `reasoning_classroom.review` | Yes | Yes | Yes | No | Own classrooms | No |
| `reasoning_global.approve` | Yes | Yes | Yes | No | **NO** | **NO** |
| `reasoning_model.publish` | Yes | Yes | Yes | No | **NO** | **NO** |

---

## 8. First Milestone Integration Example (No Secrets)

**Verified Reference:** `SRC-MM-G12-MATH-CH05-LOCAL-01` — Myanmar Grade 12 Mathematics, Chapter 5, Exercise 5.1 Q1 (Printed page `143`, PDF page `4`, SHA-256 `9bfe3de23dec7a2c87351506680e7fc240e4cc1e6bf20b5f0a1c57cbdeb219c9`, `publisher = null`, `edition = null`, `metadata_verified = false`).

```json
{
  "questionSummary": "Choose 1 shirt from 6 types, 1 pair of pants from 4 types, 1 coat from 3 types; any combination permitted.",
  "appliedNodes": [
    {
      "stableNodeId": "COUNT-PRINCIPLE-MULTIPLICATION",
      "kind": "principle",
      "justification": "All 3 selections are required, stage counts (6, 4, 3) are fixed for every prior choice, and each outfit corresponds to one unique triple.",
      "sourceLocatorRef": { "pdfPageIndex": 4, "printedPageLabel": "143", "exerciseLabel": "Exercise 5.1", "questionLabel": "Q1" }
    }
  ],
  "decisionPath": [
    {
      "recognitionPrompt": "Does one outcome require completing all these choices?",
      "chosenOption": "Yes — count directly with the multiplication principle",
      "supportingCondition": "Each category has a fixed independent count (6, 4, 3) with any combination allowed.",
      "targetStableNodeId": "COUNT-PRINCIPLE-MULTIPLICATION",
      "isTerminal": true
    }
  ],
  "workedCheckMarkdown": "6 × 4 × 3 = 72",
  "coverageStatus": "represented",
  "proposal": {
    "changeType": "no_change",
    "note": "No unnecessary permutation or combination node added; direct multiplication terminal path succeeds."
  }
}
```

---

## 9. Remaining Limitations

1. Migration `0002_chapter_learning_and_reasoning_workbench.sql` is prepared and registered in `drizzle/meta/_journal.json` but has **not** been applied to any live or production database yet; run `npm run db:migrate` against an approved staging database first.
2. Live staging integration tests against disposable fixtures (covering cross-app Teacher upload → Admin approval → Student Maze unlock) remain to be executed once staging credentials are available.
3. No separate mastery or retention formula was introduced; Foundation pass remains strictly an access gate to Maze.
