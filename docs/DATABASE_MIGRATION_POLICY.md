# Database Migration Policy

## 1. Canonical Ownership

- **Single Source of Truth**: `D:\Education_AI\edtech_ai_admin` owns the canonical Drizzle schema (`src/lib/server/db/schema/`) and the generated SQL migrations (`drizzle/`).
- **Sibling Applications**: `edtech_ai_teacher` and `edtech_ai_student` maintain compatible local Drizzle schema definitions for type-safe queries, but **must never** run conflicting production migrations or drop/alter shared columns independently.

## 2. Migration Workflow

1. Edit domain schema files in `src/lib/server/db/schema/`.
2. Generate SQL migration: `npm run db:generate`.
3. Inspect the generated SQL file in `drizzle/` before applying.
4. Apply to staging/dev first: `npm run db:migrate`.
5. Run schema compatibility checks and integration tests.
6. Communicate schema version bump and changelog to Teacher and Student app teams.

## 3. Non-Destructive Migration Rules

- **Never run destructive migrations** (`DROP TABLE`, `DROP COLUMN`, `ALTER COLUMN ... TYPE` with data loss, `TRUNCATE`) without explicit written approval and a verified Neon database snapshot/branch backup.
- Use the **Expand-and-Contract** pattern for breaking changes:
  1. **Expand**: Add new nullable column/table; backfill data.
  2. **Deploy**: Update Admin, Teacher, and Student apps to read/write the new structure.
  3. **Contract**: Only after all three apps are verified on the new schema, schedule removal of legacy columns with explicit approval.

## 4. Seed Data Policy

- Seed scripts (`src/lib/server/db/seed.ts`) are **strictly development-only**.
- Seed scripts must check `NODE_ENV !== 'production'` and refuse to run against production databases unless an explicit safety override is intentionally used for initial system role/permission bootstrap (`seed-system-roles.ts` which is idempotent and inserts only canonical `roles`, `permissions`, `role_permissions`, and default `platform_settings`).
- Never commit real credentials or production PII in seed files.
