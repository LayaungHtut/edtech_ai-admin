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

## 3. Curriculum Import Engine (Review-First)
1. **Supported Formats Only**: `PDF` (`.pdf`), `DOCX` (`.docx`), and `TXT` (`.txt`). All other formats are rejected by both extension, MIME type, and magic-byte inspection.
2. **Human-in-the-Loop Gate**: AI-extracted chapters, topics, concepts, prerequisites, materials, and questions are **never auto-published**. Every item enters `import_review_items` with `review_status = 'pending'` and a `source_reference` citation.
3. **Explicit Approval**: A `curriculum_manager`, `platform_admin`, or `super_admin` must review, optionally edit, and explicitly approve/publish items into the canonical curriculum tables.

## 4. Content Separation & 5 Teaching Modes
1. Each canonical concept supports up to five teaching modes: `visuals`, `real_life_examples`, `step_by_step`, `derivation`, and `example_problems`.
2. Canonical content (`source_scope = 'canonical'`) is managed exclusively by Admin roles with `content.write`/`content.publish`.
3. Teacher-created content (`source_scope = 'teacher'`) is scoped to a `classroom_id` and `author_id` and can never overwrite canonical curriculum records.

## 5. Platform Settings Precedence
Settings resolve in strict order:
```text
Platform Restriction (non-overridable) > Platform Default → Classroom Override → Student Override
```
- If `platform_settings.allow_classroom_override === false`, any classroom override for that key is ignored and rejected on write.
- If `platform_settings.allow_student_override === false`, any student override for that key is ignored and rejected on write.
- Security policies (session TTL caps, password rules, file size/type limits, AI daily spend caps) are **always** non-overridable.
