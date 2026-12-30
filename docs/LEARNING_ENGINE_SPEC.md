# Learning Engine Specification

## 1. Closed Learning Cycle

```text
1. Concept Map (DAG of prerequisites & relationships)
       ↓
2. Evaluation (Diagnostic / Formative / Summative assessments mapped to concepts)
       ↓
3. Error Diagnosis (Deterministic distractor/rule mapping + optional AI assistance)
       ↓
4. Adaptive Practice (Targeted drills & 5 teaching modes addressing gaps)
       ↓
5. Feedback Loop (Immediate formative feedback + hint telemetry)
       ↓
6. Reevaluation (Mastery recalculation & unlock of dependent concepts)
       ↓
7. Retention Monitoring (Spaced repetition intervals & decay tracking)
```

---

## 2. Deterministic Mastery Calculation (Non-AI Rule)

**Hard Rule**: AI models MUST **NEVER** calculate or overwrite final mastery scores.

Final mastery for `(student_id, concept_id)` is computed deterministically in server code from recorded evidence (`student_responses`, `practice_responses`, `hint_events`, `retention_attempts`):

- **Weighted Evidence Score**:
  - Summative / Diagnostic assessment responses: weight `1.0`
  - Practice responses: weight `0.5`
  - Retention check responses: weight `0.8`
  - Recency exponential decay factor: `0.85^k` where `k` is age rank of previous attempts
- **Hint Penalty**: Each hint used on a question applies a configurable penalty (default `-10%` per hint level, bounded by platform settings) to the effective credit for that response.
- **Mastery State Thresholds** (configurable in `platform_settings`):
  - `mastered`: `>= 85` with `confidence_score >= 0.75` and at least 3 evaluated responses
  - `proficient`: `70–84`
  - `developing`: `45–69`
  - `struggling`: `< 45`
  - `decaying`: previously `mastered` whose retention review is overdue or failed

---

## 3. Five Teaching Modes

Every canonical concept can provide structured content across 5 pedagogical modes:
1. **`visuals`**: Diagrams, concept visuals, geometric/flow representations (Cloudinary-backed images/SVG/video).
2. **`real_life_examples`**: Grounded everyday applications and analogies.
3. **`step_by_step`**: Procedural recipes and checklists.
4. **`derivation`**: Formal mathematical/logical proofs and first-principles derivations.
5. **`example_problems`**: Worked examples with annotated steps and common pitfall callouts.

---

## 4. Error Diagnosis & Misconceptions

- Objective question distractors (`answer_options.misconception_tag_id`) deterministically trigger a `mistake_records` entry when selected.
- For open-ended or step-proof responses, AI (`task_purpose = 'misconception_assistance'`) may propose candidate misconception tags from the canonical `misconception_tags` catalog; these are flagged `ai_assisted_diagnosis = true` and can be reviewed/overridden by teachers.

---

## 5. Retention Monitoring (Spaced Repetition)

- When a student reaches `proficient` or `mastered` on a concept, a `retention_schedules` record is created using platform-configured initial intervals (e.g., `[1, 3, 7, 14, 30, 60]` days).
- Passing a `retention_attempts` check increases `interval_days` using a bounded SM-2 style ease factor (`ease_factor` clamped to `[1.3, 2.8]`).
- Failing a retention check resets the interval to the base remediation interval, transitions `mastery_state` to `decaying`, and can trigger an `intervention_records` entry if repeated.
