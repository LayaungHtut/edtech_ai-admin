# System Architecture — EdTech AI Admin Application

## 1. Platform Topology (3 Independent Applications, 1 Canonical Database)

The Curriculum-Based AI Learning Platform consists of three independently deployed SvelteKit applications sharing a single canonical **Neon PostgreSQL** database:

1. **Admin Application (`D:\Education_AI\edtech_ai_admin`)** — *This repository*
   - Owns the canonical Drizzle ORM schema and SQL migrations (`drizzle/`).
   - Governs identity, RBAC, institutions, curricula, concept graphs, 5-mode canonical teaching materials, review-first curriculum imports, AI provider routing/limits, platform settings, analytics, and immutable audit logs.
2. **Teacher Application (`D:\Education_AI\edtech_ai_teacher`)** — *Independent sibling repo*
   - Reads published canonical curriculum/content; manages classrooms, teacher-scoped materials (`source_scope = 'teacher'`), assessments, and student interventions.
3. **Student Application (`D:\Education_AI\edtech_ai_student`)** — *Independent sibling repo*
   - Reads published canonical + enrolled classroom content; executes evaluations, adaptive practice, hints, deterministic mastery updates, and spaced-repetition retention reviews.

> **Isolation Rule**: No monorepo, no cross-folder code imports, no separate production database, and no conflicting migrations from Teacher or Student apps.

---

## 2. Closed Learning Intelligence Cycle

```text
Concept Map ──► Evaluation ──► Error Diagnosis ──► Adaptive Practice
     ▲                                                     │
     └──── Retention Monitoring ◄── Reevaluation ◄── Feedback Loop
```

- **Admin** authors and governs the **Concept Map**, canonical **5-mode Content**, **Misconception Catalog**, **Platform Settings**, and **AI Guardrails**, and monitors the entire cycle via **Analytics & Audit Logs**.
- **Deterministic Mastery**: Final mastery is never calculated by AI.

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | SvelteKit 3 + Svelte 5 (Runes) + TypeScript 6 |
| Styling | Tailwind CSS (Indigo `#4F46E5`, Inter + JetBrains Mono) |
| Database | Neon PostgreSQL + Drizzle ORM + Drizzle Kit |
| Validation | Zod |
| Media Storage | Cloudinary (signed server uploads; metadata in PostgreSQL) |
| Concept Graphs | Cytoscape.js |
| Analytics Charts | Apache ECharts |
| AI Providers | OpenRouter & Groq via server-side `AIProviderAdapter` abstraction |
| Testing | Vitest (unit/server + browser component) + Playwright (E2E) |

---

## 4. Application Directory Structure

```text
src/
├── hooks.server.ts                 # Correlation ID, security headers, DB session hydration, RBAC gate
├── lib/
│   ├── server/
│   │   ├── db/
│   │   │   ├── index.ts            # Neon HTTP + transactional Pool Drizzle clients
│   │   │   ├── schema.ts           # Canonical schema barrel
│   │   │   └── schema/             # 7 domain files + relations.ts
│   │   ├── auth/                   # scrypt password hashing, RBAC, DB sessions, handoff tokens
│   │   ├── audit/                  # Append-only audit logger with automatic secret redaction
│   │   ├── security/               # Rate limiter, magic-byte file & media validation
│   │   ├── curriculum/             # Concept relationship validator, DAG cycle detector, Cytoscape serializer
│   │   ├── content/                # Cloudinary signed upload generator, versioning helpers
│   │   ├── imports/                # PDF/DOCX/TXT parsers, durable job runner, human-review publisher
│   │   ├── ai/                     # Provider-independent router + OpenRouter & Groq adapters
│   │   └── settings/               # Platform > Classroom > Student precedence engine
│   └── components/                 # Reusable SaaS Admin UI design system components
└── routes/
    ├── (auth)/                     # /login, /reset-password, /auth/handoff
    ├── (admin)/                    # Protected Admin shell: dashboard, users, institutions, curriculum, content, imports, ai, settings, analytics, audit
    └── api/                        # Permission-checked JSON & CSV server endpoints
```

---

## 5. Security Boundaries

- All secrets (`DATABASE_URL`, `AUTH_SECRET`, `CLOUDINARY_API_SECRET`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`) live strictly in server environment variables and `$lib/server`.
- Every protected route and API endpoint enforces server-side authentication and granular RBAC permissions via `requirePermission(locals, ...)`.
- All user-controlled inputs are validated with Zod; all SQL queries are parameterized via Drizzle ORM.
- Append-only `audit_logs` capture governance and security changes with correlation IDs and automatic secret redaction.
