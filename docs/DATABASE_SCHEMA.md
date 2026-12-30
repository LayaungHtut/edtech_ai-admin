# Canonical Database Schema Specification

The **Admin Application** owns the canonical PostgreSQL schema for the entire Curriculum-Based AI Learning Platform (Admin, Teacher, and Student apps).

- **Engine**: Neon PostgreSQL 16+
- **ORM**: Drizzle ORM (`src/lib/server/db/schema/`)
- **Primary Keys**: `uuid` (`defaultRandom()`) for all domain entities
- **Timestamps**: `timestamp(..., { withTimezone: true })` stored in UTC (`created_at`, `updated_at`)
- **Naming**: `snake_case` tables and columns; explicit indexes on foreign keys, status filters, and composite lookup paths.

---

## Domain 1: Identity & Access (`src/lib/server/db/schema/identity.ts`)

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `users` | Canonical user accounts across all 3 apps | `id` (PK), `email` (unique, lowercased), `password_hash`, `status` (`active`, `suspended`, `pending_verification`, `deactivated`), `email_verified_at`, `last_login_at`, `suspended_at`, `suspended_reason`, `failed_login_attempts`, `locked_until`, `password_changed_at`, `created_at`, `updated_at` |
| `profiles` | Personal profile & display metadata (1:1 with `users`) | `id` (PK), `user_id` (FK → `users.id` UNIQUE ON DELETE CASCADE), `first_name`, `last_name`, `display_name`, `avatar_url`, `phone`, `locale`, `timezone`, `bio`, `metadata_json`, `created_at`, `updated_at` |
| `roles` | System and custom RBAC roles | `id` (PK), `slug` (unique: `super_admin`, `platform_admin`, `curriculum_manager`, `support_admin`, `teacher`, `student`), `name`, `description`, `scope` (`admin`, `teacher`, `student`), `hierarchy_rank` (int, prevents privilege escalation), `is_system` (bool) |
| `permissions` | Fine-grained capability registry | `id` (PK), `code` (unique, e.g. `users.read`, `curriculum.publish`, `ai.manage`), `resource`, `action`, `description` |
| `role_permissions` | M:N mapping between roles and permissions | `role_id` (FK → `roles.id` CASCADE), `permission_id` (FK → `permissions.id` CASCADE), composite PK `(role_id, permission_id)` |
| `user_roles` | Role assignments per user (optionally institution-scoped) | `id` (PK), `user_id` (FK → `users.id` CASCADE), `role_id` (FK → `roles.id` RESTRICT), `institution_id` (nullable FK → `institutions.id` CASCADE), `assigned_by` (nullable FK → `users.id` SET NULL), `assigned_at`, `expires_at`, unique `(user_id, role_id, institution_id)` |
| `sessions` | Database-backed auth sessions across apps | `id` (PK), `user_id` (FK → `users.id` CASCADE), `token_hash` (unique SHA-256), `app_scope` (`admin`, `teacher`, `student`), `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `revoked_reason`, `last_seen_at`, `created_at` |
| `password_reset_tokens` | *(Schema Improvement)* Time-limited single-use password reset tokens | `id` (PK), `user_id` (FK → `users.id` CASCADE), `token_hash` (unique), `expires_at`, `used_at`, `created_at` |
| `auth_handoff_tokens` | *(Schema Improvement)* Short-lived single-use cross-domain SSO handoff tokens | `id` (PK), `user_id` (FK → `users.id` CASCADE), `token_hash` (unique), `source_app`, `target_app`, `expires_at`, `consumed_at`, `created_at` |
| `institutions` | Schools, districts, or organizations | `id` (PK), `name`, `slug` (unique), `type` (`school`, `district`, `university`, `academy`, `other`), `status` (`active`, `inactive`, `suspended`), `country`, `timezone`, `contact_email`, `logo_url`, `settings_json`, `created_at`, `updated_at` |
| `institution_memberships` | User affiliation with institutions | `id` (PK), `institution_id` (FK → `institutions.id` CASCADE), `user_id` (FK → `users.id` CASCADE), `member_role` (`institution_admin`, `teacher`, `student`, `staff`), `status` (`active`, `invited`, `suspended`, `left`), `joined_at`, unique `(institution_id, user_id)` |

---

## Domain 2: Academic & Concept Graph (`src/lib/server/db/schema/academic.ts`)

Hierarchy: `Curriculum → Subject → Academic Level → Chapter → Topic → Concept`.

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `curricula` | Top-level curriculum frameworks (e.g., National Math 2026) | `id` (PK), `code` (unique), `name`, `description`, `institution_id` (nullable FK → `institutions.id` SET NULL for global vs. institutional), `status` (`draft`, `in_review`, `published`, `unpublished`, `archived`), `version` (int), `published_at`, `published_by` (FK → `users.id`), `created_by`, `created_at`, `updated_at` |
| `academic_levels` | Grade / academic levels (e.g., Grade 8, AP, Year 1) | `id` (PK), `curriculum_id` (nullable FK → `curricula.id` CASCADE), `code`, `name`, `sort_order`, `age_min`, `age_max`, `is_active`, `created_at`, `updated_at` |
| `subjects` | Disciplines within a curriculum (e.g., Mathematics, Physics) | `id` (PK), `curriculum_id` (FK → `curricula.id` CASCADE), `code`, `name`, `description`, `icon`, `color_hex`, `sort_order`, `status`, `created_at`, `updated_at`, unique `(curriculum_id, code)` |
| `chapters` | Major units under Subject + Academic Level | `id` (PK), `subject_id` (FK → `subjects.id` CASCADE), `academic_level_id` (FK → `academic_levels.id` RESTRICT), `code`, `title`, `description`, `sort_order`, `status`, `version`, `created_at`, `updated_at` |
| `topics` | Sub-units inside a chapter | `id` (PK), `chapter_id` (FK → `chapters.id` CASCADE), `code`, `title`, `description`, `sort_order`, `status`, `created_at`, `updated_at` |
| `concepts` | Atomic teachable/assessable knowledge nodes | `id` (PK), `topic_id` (FK → `topics.id` CASCADE), `code`, `name`, `slug`, `description`, `difficulty` (`foundational`, `intermediate`, `advanced`, `mastery`), `estimated_minutes` (int), `status` (`draft`, `in_review`, `published`, `unpublished`, `archived`), `version` (int), `sort_order`, `published_at`, `created_by`, `updated_by`, `created_at`, `updated_at` |
| `concept_relationships` | Directed typed edges between concepts | `id` (PK), `source_concept_id` (FK → `concepts.id` CASCADE), `target_concept_id` (FK → `concepts.id` CASCADE), `relationship_type` (`PARENT_CHILD`, `PREREQUISITE`, `RELATED_CONCEPT`, `BUILDS_UPON`, `COMMON_CONFUSION`), `strength` (numeric 0..1), `notes`, `created_by`, `created_at`; CHECK `source_concept_id <> target_concept_id`; unique `(source_concept_id, target_concept_id, relationship_type)` |
| `learning_objectives` | Measurable Bloom-aligned objectives per concept | `id` (PK), `concept_id` (FK → `concepts.id` CASCADE), `code`, `statement`, `bloom_level` (`remember`, `understand`, `apply`, `analyze`, `evaluate`, `create`), `sort_order`, `created_at`, `updated_at` |

---

## Domain 3: Educational Content (`src/lib/server/db/schema/content.ts`)

**Separation Guarantee**: `source_scope` (`canonical` | `teacher`) and optional `classroom_id` isolate official Admin-governed curriculum materials from teacher-authored classroom materials.

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `teaching_materials` | Structured learning materials across 5 teaching modes | `id` (PK), `concept_id` (FK → `concepts.id` CASCADE), `teaching_mode` (`visuals`, `real_life_examples`, `step_by_step`, `derivation`, `example_problems`), `content_format` (`markdown`, `rich_text`, `math_latex`, `worked_example`, `diagram`, `video`, `interactive`), `title`, `body_markdown`, `structured_payload_json`, `source_scope` (`canonical`, `teacher`), `classroom_id` (nullable FK → `classrooms.id` CASCADE), `status` (`draft`, `in_review`, `published`, `unpublished`, `archived`), `version` (int), `author_id` (FK → `users.id`), `reviewed_by` (nullable FK → `users.id`), `published_at`, `created_at`, `updated_at` |
| `concept_explanations` | Concise multi-level explanations (intuition, formal, remedial) | `id` (PK), `concept_id` (FK → `concepts.id` CASCADE), `explanation_type` (`intuition`, `formal`, `remedial`, `summary`, `analogy`), `reading_level`, `body_markdown`, `math_expressions_json`, `source_scope` (`canonical`, `teacher`), `classroom_id` (nullable FK), `status`, `version`, `author_id`, `created_at`, `updated_at` |
| `media_assets` | Cloudinary-backed media registry with PostgreSQL ownership | `id` (PK), `owner_id` (FK → `users.id` RESTRICT), `institution_id` (nullable FK), `concept_id` (nullable FK → `concepts.id` SET NULL), `teaching_material_id` (nullable FK → `teaching_materials.id` SET NULL), `cloudinary_public_id` (unique), `secure_url`, `resource_type` (`image`, `video`, `raw`), `mime_type`, `file_name`, `size_bytes`, `width`, `height`, `duration_seconds`, `alt_text`, `sha256_checksum`, `status` (`active`, `archived`, `deleted`), `created_at` |
| `misconception_tags` | Reusable catalog of student error patterns | `id` (PK), `code` (unique), `name`, `description`, `category` (`conceptual`, `procedural`, `computational`, `reading`, `transfer`), `severity` (`low`, `medium`, `high`), `remediation_guidance`, `created_at`, `updated_at` |
| `concept_misconceptions` | Links misconception tags to specific concepts | `id` (PK), `concept_id` (FK → `concepts.id` CASCADE), `misconception_tag_id` (FK → `misconception_tags.id` CASCADE), `example_error`, `diagnostic_cue`, `remediation_material_id` (nullable FK → `teaching_materials.id` SET NULL), unique `(concept_id, misconception_tag_id)` |
| `content_versions` | Immutable version snapshots for rollback & review | `id` (PK), `entity_type` (`curriculum`, `concept`, `teaching_material`, `concept_explanation`), `entity_id` (uuid), `version_number` (int), `snapshot_json`, `change_summary`, `created_by` (FK → `users.id`), `created_at`, unique `(entity_type, entity_id, version_number)` |

---

## Domain 4: Classroom & Settings (`src/lib/server/db/schema/classroom.ts`)

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `classrooms` | Teacher-led classes bound to an institution and curriculum | `id` (PK), `institution_id` (FK → `institutions.id` CASCADE), `curriculum_id` (nullable FK → `curricula.id` SET NULL), `subject_id` (nullable FK → `subjects.id` SET NULL), `academic_level_id` (nullable FK → `academic_levels.id` SET NULL), `name`, `code` (unique), `term`, `status` (`active`, `archived`), `created_by` (FK → `users.id`), `created_at`, `updated_at` |
| `classroom_memberships` | Teachers and students enrolled in a classroom | `id` (PK), `classroom_id` (FK → `classrooms.id` CASCADE), `user_id` (FK → `users.id` CASCADE), `role` (`lead_teacher`, `co_teacher`, `student`), `status` (`active`, `invited`, `dropped`), `enrolled_at`, unique `(classroom_id, user_id)` |
| `classroom_settings` | Classroom-level overrides (bounded by platform restrictions) | `id` (PK), `classroom_id` (FK → `classrooms.id` UNIQUE CASCADE), `settings_json`, `updated_by` (FK → `users.id`), `updated_at` |
| `student_settings` | Student-level preference overrides (bounded by platform + classroom) | `id` (PK), `student_id` (FK → `users.id` UNIQUE CASCADE), `settings_json`, `updated_at` |

---

## Domain 5: Assessments (`src/lib/server/db/schema/assessment.ts`)

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `assessments` | Diagnostic, formative, summative, and retention evaluations | `id` (PK), `title`, `description`, `assessment_type` (`diagnostic`, `formative`, `summative`, `practice_check`, `retention_check`), `source_scope` (`canonical`, `teacher`), `curriculum_id` (nullable FK), `classroom_id` (nullable FK), `status` (`draft`, `published`, `archived`), `time_limit_minutes`, `pass_threshold_pct`, `max_attempts`, `shuffle_questions`, `author_id` (FK → `users.id`), `created_at`, `updated_at` |
| `assessment_questions` | Questions belonging to an assessment or question bank | `id` (PK), `assessment_id` (nullable FK → `assessments.id` CASCADE), `source_scope` (`canonical`, `teacher`), `question_type` (`mcq_single`, `mcq_multi`, `numeric`, `short_answer`, `step_proof`, `true_false`), `prompt_markdown`, `solution_markdown`, `hints_json`, `difficulty` (`foundational`, `intermediate`, `advanced`, `mastery`), `points` (numeric), `sort_order`, `status`, `author_id`, `created_at`, `updated_at` |
| `answer_options` | Choices for objective questions | `id` (PK), `question_id` (FK → `assessment_questions.id` CASCADE), `label`, `option_markdown`, `is_correct` (bool), `misconception_tag_id` (nullable FK → `misconception_tags.id` SET NULL), `feedback_markdown`, `sort_order` |
| `question_concept_mappings` | M:N mapping of questions to concepts with weight | `question_id` (FK → `assessment_questions.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `weight` (numeric default 1.0), `is_primary` (bool), PK `(question_id, concept_id)` |
| `question_misconception_mappings` | Maps questions/distractors to detectable misconceptions | `id` (PK), `question_id` (FK → `assessment_questions.id` CASCADE), `misconception_tag_id` (FK → `misconception_tags.id` CASCADE), `answer_option_id` (nullable FK → `answer_options.id` SET NULL), `detection_rule_json` |
| `assessment_assignments` | Assigns assessments to classrooms or individual students | `id` (PK), `assessment_id` (FK → `assessments.id` CASCADE), `classroom_id` (nullable FK → `classrooms.id` CASCADE), `student_id` (nullable FK → `users.id` CASCADE), `assigned_by` (FK → `users.id`), `available_from`, `due_at`, `status` (`scheduled`, `open`, `closed`) |
| `assessment_attempts` | Individual student attempts on an assessment | `id` (PK), `assessment_id` (FK → `assessments.id` RESTRICT), `assignment_id` (nullable FK → `assessment_assignments.id` SET NULL), `student_id` (FK → `users.id` CASCADE), `attempt_number` (int), `status` (`in_progress`, `submitted`, `graded`, `abandoned`), `score_raw`, `score_max`, `score_pct`, `started_at`, `submitted_at`, `graded_at` |
| `student_responses` | Per-question student answers within an attempt | `id` (PK), `attempt_id` (FK → `assessment_attempts.id` CASCADE), `question_id` (FK → `assessment_questions.id` RESTRICT), `selected_option_ids_json`, `response_text`, `is_correct` (bool), `points_awarded`, `time_spent_seconds`, `detected_misconception_id` (nullable FK), `feedback_markdown`, `answered_at` |

---

## Domain 6: Learning Intelligence (`src/lib/server/db/schema/learning.ts`)

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `mastery_records` | Deterministic mastery state per `(student, concept)` | `id` (PK), `student_id` (FK → `users.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `mastery_score` (numeric 0..100), `confidence_score` (numeric 0..1), `mastery_state` (`not_started`, `struggling`, `developing`, `proficient`, `mastered`, `decaying`), `attempts_count`, `correct_count`, `streak_count`, `last_evaluated_at`, `updated_at`, unique `(student_id, concept_id)` |
| `mistake_records` | Logged errors and diagnosed misconceptions | `id` (PK), `student_id` (FK → `users.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `misconception_tag_id` (nullable FK → `misconception_tags.id` SET NULL), `source_type` (`assessment`, `practice`, `retention`), `source_response_id` (uuid), `error_summary`, `ai_assisted_diagnosis` (bool), `resolved_at`, `created_at` |
| `practice_sessions` | Adaptive practice runs | `id` (PK), `student_id` (FK → `users.id` CASCADE), `classroom_id` (nullable FK), `target_concept_id` (nullable FK → `concepts.id`), `mode` (`adaptive`, `remediation`, `drill`, `mixed_review`), `status` (`active`, `completed`, `abandoned`), `questions_total`, `questions_correct`, `started_at`, `completed_at` |
| `practice_responses` | Individual answers inside a practice session | `id` (PK), `session_id` (FK → `practice_sessions.id` CASCADE), `question_id` (nullable FK → `assessment_questions.id`), `concept_id` (FK → `concepts.id`), `is_correct`, `hints_used`, `time_spent_seconds`, `response_payload_json`, `feedback_markdown`, `created_at` |
| `hint_events` | Telemetry of hint requests for mastery penalty & analytics | `id` (PK), `student_id` (FK → `users.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `question_id` (nullable FK), `practice_session_id` (nullable FK), `hint_level` (int), `hint_source` (`authored`, `ai_generated`), `created_at` |
| `learning_activity_events` | Unified event stream for engagement analytics | `id` (PK), `user_id` (FK → `users.id` CASCADE), `institution_id` (nullable FK), `classroom_id` (nullable FK), `concept_id` (nullable FK), `event_type` (`content_view`, `practice_start`, `practice_complete`, `assessment_submit`, `hint_request`, `retention_review`, `login`), `duration_seconds`, `metadata_json`, `occurred_at` |
| `retention_schedules` | Spaced-repetition next review schedule per `(student, concept)` | `id` (PK), `student_id` (FK → `users.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `interval_days` (numeric), `ease_factor` (numeric), `repetition_count` (int), `next_review_at`, `last_reviewed_at`, `status` (`scheduled`, `due`, `overdue`, `paused`), unique `(student_id, concept_id)` |
| `retention_attempts` | Outcomes of scheduled retention checks | `id` (PK), `schedule_id` (FK → `retention_schedules.id` CASCADE), `student_id` (FK → `users.id` CASCADE), `concept_id` (FK → `concepts.id` CASCADE), `recall_score` (numeric 0..100), `passed` (bool), `interval_before_days`, `interval_after_days`, `attempted_at` |
| `intervention_records` | Teacher/system interventions for struggling students | `id` (PK), `student_id` (FK → `users.id` CASCADE), `classroom_id` (nullable FK), `concept_id` (nullable FK), `created_by` (FK → `users.id`), `trigger_type` (`manual`, `mastery_drop`, `repeated_misconception`, `retention_failure`), `status` (`open`, `in_progress`, `resolved`, `dismissed`), `notes`, `action_plan_json`, `resolved_at`, `created_at`, `updated_at` |

---

## Domain 7: Platform, AI, Settings, Audit & Imports (`src/lib/server/db/schema/platform.ts`)

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `platform_settings` | *(Schema Improvement)* Canonical typed platform settings & override locks | `id` (PK), `category` (`registration`, `academic`, `assessment`, `hints`, `practice`, `retention`, `ai`, `files`, `notifications`, `security`), `key` (unique), `value_json`, `allow_classroom_override` (bool), `allow_student_override` (bool), `description`, `updated_by` (FK → `users.id`), `updated_at` |
| `ai_provider_configs` | Provider/model routing, defaults, fallback, and guardrails (no raw keys stored in DB) | `id` (PK), `name`, `provider` (`openrouter`, `groq`), `model_id`, `task_purpose` (`curriculum_extraction`, `explanation_generation`, `question_generation`, `misconception_assistance`, `feedback_generation`, `practice_recommendation`, `general`), `is_default` (bool), `fallback_priority` (int), `is_enabled` (bool), `temperature` (numeric), `max_tokens` (int), `timeout_ms` (int), `daily_token_limit` (int), `monthly_budget_usd` (numeric), `last_health_status` (`healthy`, `degraded`, `unhealthy`, `unknown`), `last_health_check_at`, `last_health_latency_ms`, `updated_by`, `created_at`, `updated_at` |
| `ai_usage_logs` | Token, latency, cost, and error telemetry per AI call | `id` (PK), `provider_config_id` (nullable FK → `ai_provider_configs.id` SET NULL), `provider`, `model_id`, `task_purpose`, `actor_user_id` (nullable FK → `users.id` SET NULL), `institution_id` (nullable FK), `prompt_tokens`, `completion_tokens`, `total_tokens`, `estimated_cost_usd`, `latency_ms`, `status` (`success`, `fallback_success`, `error`, `timeout`, `rate_limited`), `error_code`, `correlation_id`, `created_at` |
| `notifications` | In-app and queued notifications | `id` (PK), `user_id` (FK → `users.id` CASCADE), `type`, `title`, `body`, `action_url`, `is_read` (bool), `read_at`, `created_at` |
| `audit_logs` | Append-only governance & security audit trail | `id` (PK), `actor_user_id` (nullable FK → `users.id` SET NULL), `actor_role`, `action` (e.g. `user.role.updated`, `curriculum.published`), `resource_type`, `resource_id`, `before_json`, `after_json`, `metadata_json`, `ip_address`, `user_agent`, `correlation_id`, `created_at` |
| `document_imports` | Uploaded source documents for curriculum extraction | `id` (PK), `uploaded_by` (FK → `users.id` RESTRICT), `institution_id` (nullable FK), `target_curriculum_id` (nullable FK → `curricula.id` SET NULL), `file_name`, `mime_type`, `file_extension` (`pdf`, `docx`, `txt`), `size_bytes`, `sha256_checksum`, `storage_url`, `cloudinary_public_id`, `extracted_text`, `status` (`uploaded`, `extracting`, `analyzing`, `awaiting_review`, `partially_approved`, `approved`, `rejected`, `failed`), `error_message`, `created_at`, `updated_at` |
| `document_processing_jobs` | Durable job state machine for long-running parsing & AI analysis | `id` (PK), `import_id` (FK → `document_imports.id` CASCADE), `job_type` (`text_extraction`, `curriculum_analysis`, `content_proposal`), `status` (`queued`, `running`, `completed`, `failed`, `cancelled`), `attempts` (int), `max_attempts` (int), `progress_pct` (int), `result_payload_json`, `error_message`, `started_at`, `completed_at`, `created_at`, `updated_at` |
| `import_review_items` | *(Schema Improvement)* Granular proposed chapters/topics/concepts/links/materials/questions with source citations for human review | `id` (PK), `import_id` (FK → `document_imports.id` CASCADE), `item_type` (`chapter`, `topic`, `concept`, `learning_objective`, `relationship`, `teaching_material`, `question`), `proposed_payload_json`, `edited_payload_json`, `source_reference` (page/section/quote), `confidence_score`, `review_status` (`pending`, `approved`, `rejected`, `published`), `reviewed_by` (nullable FK → `users.id`), `reviewed_at`, `published_entity_id` (nullable uuid), `created_at`, `updated_at` |

---

## Documented Schema Improvements

1. **`platform_settings`**: Added to cleanly persist Section 12 platform policies with explicit `allow_classroom_override` and `allow_student_override` flags so non-overridable platform restrictions are enforced structurally.
2. **`password_reset_tokens` & `auth_handoff_tokens`**: Added for secure password resets and cross-domain SSO handoff across Admin, Teacher, and Student apps without third-party cookies.
3. **`import_review_items`**: Added to make the review-first curriculum import workflow granular, editable, auditable, and traceable to exact source references before human publication.
4. **Canonical vs. Teacher Content Isolation**: Explicit `source_scope` (`canonical` | `teacher`) and `classroom_id` columns on `teaching_materials`, `concept_explanations`, `assessments`, and `assessment_questions` guarantee teachers never overwrite canonical curriculum content.
