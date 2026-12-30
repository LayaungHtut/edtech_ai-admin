import { redirect } from '@sveltejs/kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { authHandoffTokens, roles, userRoles, users } from '#lib/server/db/schema';
import { ADMIN_ROLE_SLUGS } from '#lib/server/auth/rbac';
import {
	createAdminSession,
	hashOpaqueToken,
	setSessionCookie
} from '#lib/server/auth/session';
import { recordAuditLog } from '#lib/server/audit/logger';

/**
 * Consumes a single-use 60-second cross-app SSO handoff token (?token=...)
 * and establishes a first-party HttpOnly Admin session cookie.
 */
export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	const rawToken = url.searchParams.get('token')?.trim();
	if (!rawToken || rawToken.length < 16) {
		redirect(303, '/login');
	}

	const tokenHash = hashOpaqueToken(rawToken);
	const now = new Date();

	// Atomically consume token only if unconsumed, unexpired, and targeting 'admin'
	const [consumed] = await db
		.update(authHandoffTokens)
		.set({ consumedAt: now })
		.where(
			and(
				eq(authHandoffTokens.tokenHash, tokenHash),
				eq(authHandoffTokens.targetApp, 'admin'),
				isNull(authHandoffTokens.consumedAt),
				gt(authHandoffTokens.expiresAt, now)
			)
		)
		.returning();

	if (!consumed) {
		redirect(303, '/login');
	}

	const [user] = await db
		.select({ id: users.id, status: users.status })
		.from(users)
		.where(eq(users.id, consumed.userId))
		.limit(1);

	if (!user || user.status !== 'active') {
		redirect(303, '/login');
	}

	const assignedRoles = await db
		.select({ slug: roles.slug, scope: roles.scope })
		.from(userRoles)
		.innerJoin(roles, eq(roles.id, userRoles.roleId))
		.where(eq(userRoles.userId, user.id));

	const isAdmin = assignedRoles.some((r) => r.scope === 'admin' || ADMIN_ROLE_SLUGS.has(r.slug));
	if (!isAdmin) {
		redirect(303, '/login');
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
		action: 'auth.handoff.consumed',
		resourceType: 'session',
		resourceId: session.sessionId,
		metadata: { sourceApp: consumed.sourceApp },
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	redirect(303, '/');
};
