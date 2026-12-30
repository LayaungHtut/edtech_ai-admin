import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { roles, userRoles, users } from '#lib/server/db/schema';
import { loginSchema } from '#lib/schemas';
import { verifyPassword } from '#lib/server/auth/password';
import { createAdminSession, setSessionCookie } from '#lib/server/auth/session';
import { ADMIN_ROLE_SLUGS } from '#lib/server/auth/rbac';
import { checkRateLimit } from '#lib/server/security/rate-limit';
import { sanitizeRedirectPath } from '#lib/server/security/http';
import { recordAuditLog } from '#lib/server/audit/logger';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) {
		redirect(303, sanitizeRedirectPath(url.searchParams.get('next')));
	}
	return {
		next: sanitizeRedirectPath(url.searchParams.get('next'))
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, locals }) => {
		const formData = await request.formData();
		const parsed = loginSchema.safeParse({
			email: formData.get('email'),
			password: formData.get('password'),
			next: formData.get('next') || undefined
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid login credentials.',
				email: String(formData.get('email') ?? '')
			});
		}

		const { email, password, next } = parsed.data;
		const rateKey = `login:${locals.clientIp}:${email}`;
		const rate = checkRateLimit(rateKey, { windowMs: 15 * 60 * 1000, maxRequests: 15 });
		if (!rate.allowed) {
			return fail(429, {
				error: `Too many login attempts. Please try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
				email
			});
		}

		const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

		if (!user) {
			return fail(401, { error: 'Invalid email or password.', email });
		}

		if (user.lockedUntil && user.lockedUntil > new Date()) {
			return fail(423, {
				error: 'Account temporarily locked due to repeated failed attempts. Try again later.',
				email
			});
		}

		if (user.status !== 'active') {
			return fail(403, {
				error: `Account is currently ${user.status}. Contact a Super Admin.`,
				email
			});
		}

		const validPassword = await verifyPassword(password, user.passwordHash);
		if (!validPassword) {
			const attempts = user.failedLoginAttempts + 1;
			const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS) : null;
			await db
				.update(users)
				.set({ failedLoginAttempts: attempts, lockedUntil, updatedAt: new Date() })
				.where(eq(users.id, user.id));

			await recordAuditLog({
				actorUserId: user.id,
				action: 'auth.login.failed',
				resourceType: 'user',
				resourceId: user.id,
				metadata: { attempts, locked: Boolean(lockedUntil) },
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});

			return fail(401, { error: 'Invalid email or password.', email });
		}

		// Verify user holds at least one Admin role
		const assignedRoles = await db
			.select({ slug: roles.slug, scope: roles.scope })
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.where(eq(userRoles.userId, user.id));

		const isAdmin = assignedRoles.some((r) => r.scope === 'admin' || ADMIN_ROLE_SLUGS.has(r.slug));
		if (!isAdmin) {
			return fail(403, {
				error: 'Access denied. This portal is restricted to authorized administrators.',
				email
			});
		}

		const session = await createAdminSession({
			userId: user.id,
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent
		});
		setSessionCookie(cookies, session.rawToken, session.expiresAt);

		await recordAuditLog({
			actorUserId: user.id,
			actorRole: assignedRoles[0]?.slug ?? 'admin',
			action: 'auth.login.success',
			resourceType: 'session',
			resourceId: session.sessionId,
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		redirect(303, sanitizeRedirectPath(next));
	}
};
