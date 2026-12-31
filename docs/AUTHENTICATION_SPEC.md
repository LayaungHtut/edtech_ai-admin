# Authentication & Authorization Specification

## 1. Role Hierarchy & RBAC

| Role Slug | Display Name | Scope | Hierarchy Rank | Core Responsibilities |
| --- | --- | --- | --- | --- |
| `super_admin` | Super Admin | `admin` | 100 | Full platform control, role/permission management, AI & security policy overrides, super-admin assignment |
| `platform_admin` | Platform Admin | `admin` | 80 | User & institution management, platform settings, analytics, AI configs, audit log inspection (cannot escalate to `super_admin`) |
| `curriculum_manager` | Curriculum Manager | `admin` | 60 | Curricula, subjects, levels, chapters, topics, concepts, relationships, 5-mode content, document imports & approval |
| `support_admin` | Support Admin | `admin` | 40 | User lookup, account support, session revocation, password reset assistance, read-only audit/analytics |
| `teacher` | Teacher | `teacher` | 20 | Classroom management, teacher-scoped content & assessments (denied access to Admin App) |
| `student` | Student | `student` | 10 | Learning, practice, assessments (denied access to Admin App) |

**Privilege Escalation Prevention**:
- A user can **never** assign or revoke a role with `hierarchy_rank >= actor.maxHierarchyRank` (except `super_admin` managing peers with explicit confirmation).
- A user cannot remove their own `super_admin` role if they are the last active `super_admin`.
- Every Admin route verifies both valid session (`app_scope = 'admin'`) and explicit permission codes (e.g., `users.write`, `curriculum.publish`, `ai.manage`).

---

## 2. Password Security

- **Hashing**: Node.js `crypto.scrypt` (maintained in Node.js core, OWASP-recommended memory-hard KDF) with 16-byte random salt, `N = 16384`, `r = 8`, `p = 1`, `keylen = 64`, stored as versioned string `scrypt$16384$8$1$<saltHex>$<hashHex>`.
- **Verification**: Constant-time comparison via `crypto.timingSafeEqual`.
- **Policy**: Minimum 12 characters, breached/common password checks, account lockout after 5 consecutive failed attempts (15-minute cooldown), forced session revocation on password change or suspension.

---

## 3. Database-Backed Sessions

- Session token: 32 bytes from `crypto.randomBytes(32)` encoded as base64url.
- **Storage**: Only `SHA-256(token)` is stored in `sessions.token_hash`; raw token exists only in the `HttpOnly` cookie.
- **Cookie Flags**: `HttpOnly`, `Secure` (in production), `SameSite=Lax`, `Path=/`, `Max-Age=28800` (8 hours idle/sliding or 24 hours absolute).
- **Revocation**: Logout, suspension, password change, or admin session kill sets `sessions.revoked_at = NOW()`.
- **Account Status Check**: Every request checks `users.status === 'active'` so suspended accounts are blocked immediately even if a cookie is still present.

---

## 4. Cross-App Authentication Contract (Admin, Teacher, Student)

All three apps are independently deployed. Local in-memory sessions are **forbidden**.

### Scenario A: Shared Parent Domain (Subdomains)
Example: `admin.edtech.example.com`, `teacher.edtech.example.com`, `student.edtech.example.com`.
- Cookie `Domain=.edtech.example.com` is **optional**; by default, we recommend **app-scoped cookies** (`edtech_admin_session`, `edtech_teacher_session`, `edtech_student_session`) so an admin session cookie is never needlessly transmitted to student endpoints.
- If unified SSO cookie is configured via `AUTH_COOKIE_DOMAIN`, each app still validates `user_roles` for its required `app_scope` against the shared `sessions` table in Neon PostgreSQL.

### Scenario B: Unrelated Domains (e.g., `admin-app.vercel.app`, `teacher-app.netlify.app`)
- **Do not rely on third-party cookies.**
- Use the **Single-Use Signed Token Handoff** backed by `auth_handoff_tokens`:
  1. Source app authenticates user and creates a 60-second single-use random token, storing `SHA-256(token)` in `auth_handoff_tokens` with `target_app` and `user_id`.
  2. Source app redirects to `https://<target-app>/auth/handoff?token=<rawToken>`.
  3. Target app hashes the token, atomically marks `consumed_at = NOW()` inside a DB transaction (rejecting expired or already-consumed tokens), verifies the user holds a valid role for `target_app`, creates a new local first-party `HttpOnly` session cookie in `sessions`, and redirects to `/`.

---

## 5. Rate Limiting & CSRF

- **Rate Limiting**: Sliding-window rate limiter on `/login`, `/reset-password`, `/api/imports/upload`, and `/api/ai/*` keyed by IP + normalized email/user ID.
- **CSRF Protection**: SvelteKit's built-in `Origin` header check is enabled for all state-changing `POST`/`PUT`/`PATCH`/`DELETE` requests, combined with `SameSite=Lax` cookies.

---

## 6. Teacher & Student Onboarding, Signup Approval & Temporary Passwords

Because Admin, Teacher (`edtech_ai_teacher`), and Student (`edtech_ai_student`) share one canonical Neon PostgreSQL database:

1. **Self-Signup Pending Admin Approval**:
   - When a teacher or student signs up in the Teacher or Student app, that app inserts into `users` with `status = 'pending_verification'`, creates `profiles`, assigns the `teacher` or `student` role in `user_roles`, and optionally inserts `institution_memberships` with `status = 'invited'`.
   - Login in Teacher/Student apps MUST block accounts where `users.status !== 'active'`.
   - In the Admin Console (`/users`), administrators see all pending signups in the **Pending Approvals** queue and can:
     - **Approve**: Sets `users.status = 'active'`, `approved_at = NOW()`, `approved_by = admin.id`, `email_verified_at = NOW()`, activates `institution_memberships`, and records `user.signup.approved` in `audit_logs`.
     - **Reject**: Sets `users.status = 'deactivated'`, `rejection_reason`, `suspended_at = NOW()`, revokes any sessions, and records `user.signup.rejected` in `audit_logs`.
2. **Admin-Provisioned Teacher & Student Accounts (Temporary Password)**:
   - Administrators can directly create Teacher or Student accounts from `/users` using either a manually specified temporary password or an auto-generated cryptographically strong temporary password.
   - `users.must_change_password` is set to `true` (and `status = 'active'`, `approved_at = NOW()`, `approved_by = admin.id`).
   - Teacher and Student apps inspect `users.must_change_password === true` upon login and prompt the user to set a personal password before accessing the app (setting `must_change_password = false` and `password_changed_at = NOW()`).
   - Administrators can also issue a new temporary password for an existing user from `/users/[id]`, which revokes all active sessions and sets `must_change_password = true`.
