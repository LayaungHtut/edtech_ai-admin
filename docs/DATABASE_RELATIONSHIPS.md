# Database Relationships, Constraints & RLS Policy

## 1. Entity Relationship Overview

```text
institutions ──< institution_memberships >── users ──1:1── profiles
     │                                         │
     ├──< classrooms ──< classroom_memberships │──< user_roles >── roles ──< role_permissions >── permissions
     │        └──1:1── classroom_settings      │──< sessions / password_reset_tokens / auth_handoff_tokens
     │                                         └──1:1── student_settings
     └──< curricula
              ├──< academic_levels
              └──< subjects
                      └──< chapters (links academic_levels)
                              └──< topics
                                      └──< concepts
                                              ├──< concept_relationships (self-referencing DAG/graph)
                                              ├──< learning_objectives
                                              ├──< teaching_materials ──< media_assets
                                              ├──< concept_explanations
                                              ├──< concept_misconceptions >── misconception_tags
                                              ├──< question_concept_mappings >── assessment_questions
                                              ├──< mastery_records
                                              ├──< retention_schedules ──< retention_attempts
                                              └──< mistake_records / hint_events / intervention_records
```

---

## 2. Deletion Policies (Referential Integrity)

| Relationship | `ON DELETE` Policy | Rationale |
| --- | --- | --- |
| `profiles.user_id → users.id` | `CASCADE` | Profile cannot exist without user |
| `sessions.user_id → users.id` | `CASCADE` | Deleting a user immediately invalidates all sessions |
| `user_roles.role_id → roles.id` | `RESTRICT` | Prevents deleting a role still assigned to users |
| `chapters.academic_level_id → academic_levels.id` | `RESTRICT` | Prevents orphaning chapters when an academic level is referenced |
| `concepts.topic_id → topics.id` | `CASCADE` | Deleting a draft topic cleans up child draft concepts; published entities use `archived` status instead of hard delete |
| `concept_relationships.(source|target) → concepts.id` | `CASCADE` | Removes dangling graph edges |
| `assessment_attempts.assessment_id → assessments.id` | `RESTRICT` | Preserves student grading history; archive assessments instead of deleting |
| `student_responses.question_id → assessment_questions.id` | `RESTRICT` | Preserves historical answer auditability |
| `audit_logs.actor_user_id → users.id` | `SET NULL` | Audit records are immutable and must survive user removal |
| `ai_usage_logs.provider_config_id → ai_provider_configs.id` | `SET NULL` | Cost/usage history survives config cleanup |
| `document_imports.uploaded_by → users.id` | `RESTRICT` | Retains provenance of imported curriculum documents |

---

## 3. Indexing Strategy

- **Identity**: Unique index on `lower(users.email)`, index on `users.status`, index on `sessions.token_hash` (unique) and `(sessions.user_id, sessions.expires_at)`, composite unique on `user_roles(user_id, role_id, institution_id)`.
- **Academic**: Composite index on `chapters(subject_id, academic_level_id, sort_order)`, index on `concepts(topic_id, status)`, unique index on `concept_relationships(source_concept_id, target_concept_id, relationship_type)` plus reverse lookup index on `target_concept_id`.
- **Content**: Composite index on `teaching_materials(concept_id, teaching_mode, source_scope, status)`, unique index on `media_assets.cloudinary_public_id`, unique index on `content_versions(entity_type, entity_id, version_number)`.
- **Learning & Analytics**: Unique index on `mastery_records(student_id, concept_id)`, index on `learning_activity_events(occurred_at, event_type)` and `(institution_id, occurred_at)`, index on `retention_schedules(status, next_review_at)`.
- **Governance**: Index on `audit_logs(created_at DESC)`, `audit_logs(resource_type, resource_id)`, `audit_logs(actor_user_id)`, `audit_logs(correlation_id)`, and `ai_usage_logs(created_at DESC, provider, task_purpose)`.

---

## 4. PostgreSQL Row-Level Security (RLS) Defense-in-Depth

Authorization is **always** enforced in SvelteKit server code (`requirePermission` / `requireRole`). As defense in depth for shared Neon PostgreSQL access across Admin, Teacher, and Student applications:

1. Use dedicated PostgreSQL roles per application (`app_admin_role`, `app_teacher_role`, `app_student_role`) when deploying to production.
2. Enable RLS on sensitive tenant/student tables (`mastery_records`, `student_responses`, `assessment_attempts`, `mistake_records`, `intervention_records`, `audit_logs`).
3. Set session context via `SET LOCAL app.current_user_id = ...; SET LOCAL app.current_app = 'admin';` inside transactions when enforcing RLS policies.
4. Restrict `audit_logs` to `INSERT` + `SELECT` only (revoke `UPDATE` and `DELETE` from application DB roles) to enforce append-only immutability at the database engine level.
