# Business Rules & Governance Specification

## 1. User & Role Governance
1. **No Self-Escalation**: No user may grant themselves higher roles or additional permissions.
2. **Last Super Admin Protection**: The system blocks suspending, deactivating, or demoting the final active `super_admin`.
3. **Sensitive Operation Confirmation**: Account suspension, role changes, curriculum publication/archival, AI provider key-env switching, and security policy edits require explicit UI confirmation and generate an immutable audit log entry.
4. **Immediate Suspension Effect**: Suspending a user atomically revokes all active rows in `sessions` for that user.

## 2. Curriculum & Concept Graph Governance
1. **Strict Hierarchy**: `Curriculum → Subject → Academic Level → Chapter → Topic → Concept`.
2. **Lifecycle States**: `draft → in_review → published → unpublished → archived`.
   - Only `published` concepts and canonical materials are visible to Teacher and Student apps.
   - Publishing a concept creates an immutable snapshot in `content_versions`.
3. **Concept Relationship Validation**:
   - Self-loops (`source_concept_id === target_concept_id`) are forbidden.
   - Duplicate `(source_concept_id, target_concept_id, relationship_type)` edges are forbidden.
   - **Cycle Detection (DAG Enforcement)**: `PREREQUISITE` and `PARENT_CHILD` graphs MUST remain acyclic. Before inserting any `PREREQUISITE` or `PARENT_CHILD` edge `(A → B)`, the server runs a graph traversal (DFS/BFS) to verify `A` is not reachable from `B`. If a cycle would be formed, the write is rejected with the cycle path.
   - `RELATED_CONCEPT`, `BUILDS_UPON`, and `COMMON_CONFUSION` are validated for non-self-loop and uniqueness (`BUILDS_UPON` also warns/prevents direct cycles).

## 3. Strict Admin vs. Teacher Role Boundary
1. **Admin Owns Platform & Organizational Structure**:
   - Schools (`institutions`: create, edit, suspend/activate).
   - Teacher and Student accounts (`/users`: create with temporary password, approve/decline signups, edit profiles, suspend, attach to schools).
   - Academic skeleton (`/curriculum`: Curricula, Grades/Academic Levels, Subjects, Chapters, Topics, Concepts).
   - Classrooms (`/classrooms`: create/edit classes linked to School, Grade, and Subject; assign/remove Teachers and enroll/remove Students).
   - RBAC, platform settings, reasoning governance approvals, and immutable `audit_logs`.
2. **Teacher Exclusively Owns Lecture Uploads & Teaching Content**:
   - Uploading lecture files/PDFs (`curriculum.import`, `lectures.manage`).
   - Authoring and publishing 5-stage lecture materials (`teaching_materials`, `concept_explanations`) via `content.write` and `content.publish`.
   - Authoring/publishing Foundation & Maze assessments and running the Mathematical Reasoning Classification Workbench for their assigned classes.
   - **Hard Enforcement**: Even `super_admin` is blocked server-side (`TEACHER_ONLY_PERMISSIONS`) from uploading lecture files or authoring/publishing `teaching_materials` in the Admin app (`403 Forbidden`).

## 4. Content Separation & 5 Teaching Modes
1. Each concept supports five teaching modes: `visuals`, `real_life_examples`, `step_by_step` (student-facing "First principle"), `derivation`, and `example_problems`.
2. Teacher-created content (`source_scope = 'teacher'`) is scoped to assigned `classroom_id` and `author_id`. Admin retains read-only audit visibility (`content.read`) without lecture upload or authoring privileges.

## 5. Platform Settings Precedence
Settings resolve in strict order:
```text
Platform Restriction (non-overridable) > Platform Default → Classroom Override → Student Override
```
- If `platform_settings.allow_classroom_override === false`, any classroom override for that key is ignored and rejected on write.
- If `platform_settings.allow_student_override === false`, any student override for that key is ignored and rejected on write.
- Security policies (session TTL caps, password rules, file size/type limits, AI daily spend caps) are **always** non-overridable.
