import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db';
import {
	authHandoffTokens,
	permissions,
	profiles,
	rolePermissions,
	roles,
	sessions,
	userRoles,
	users
} from '#lib/server/db/schema';

export const ADMIN_SESSION_COOKIE = 'edtech_admin_session';
const DEFAULT_SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const HANDOFF_TTL_SECONDS = 60;

export function hashOpaqueToken(rawToken: string): string {
	return createHash('sha256').update(rawToken).digest('hex');
}

export function generateOpaqueToken(): string {
	return randomBytes(32).toString('base64url');
}

export function getSessionTtlSeconds(): number {
	const parsed = Number(process.env.SESSION_TTL_SECONDS ?? DEFAULT_SESSION_TTL_SECONDS);
	return Number.isFinite(parsed) && parsed >= 300 && parsed <= 86400
		? parsed
		: DEFAULT_SESSION_TTL_SECONDS;
}

export function setSessionCookie(cookies: Cookies, rawToken: string, expiresAt: Date): void {
	const isProd = process.env.NODE_ENV === 'production';
	const cookieDomain = process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined;
	cookies.set(ADMIN_SESSION_COOKIE, rawToken, {
		path: '/',
		httpOnly: true,
		secure: isProd,
		sameSite: 'lax',
		expires: expiresAt,
		...(cookieDomain ? { domain: cookieDomain } : {})
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	const cookieDomain = process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined;
	cookies.delete(ADMIN_SESSION_COOKIE, {
		path: '/',
		...(cookieDomain ? { domain: cookieDomain } : {})
	});
}

export async function createAdminSession(params: {
	userId: string;
	ipAddress: string;
	userAgent: string;
}): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
	const rawToken = generateOpaqueToken();
	const tokenHash = hashOpaqueToken(rawToken);
	const expiresAt = new Date(Date.now() + getSessionTtlSeconds() * 1000);

	const [created] = await db
		.insert(sessions)
		.values({
			userId: params.userId,
			tokenHash,
			appScope: 'admin',
			ipAddress: params.ipAddress,
			userAgent: params.userAgent,
			expiresAt
		})
		.returning({ id: sessions.id });

	await db
		.update(users)
		.set({ lastLoginAt: new Date(), failedLoginAttempts: 0, lockedUntil: null })
		.where(eq(users.id, params.userId));

	return { rawToken, sessionId: created.id, expiresAt };
}

export async function validateAdminSession(rawToken: string): Promise<{
	user: App.AuthenticatedUser;
	session: App.ActiveSession;
} | null> {
	const tokenHash = hashOpaqueToken(rawToken);
	const now = new Date();

	const [sessionRow] = await db
		.select()
		.from(sessions)
		.where(
			and(
				eq(sessions.tokenHash, tokenHash),
				eq(sessions.appScope, 'admin'),
				isNull(sessions.revokedAt),
				gt(sessions.expiresAt, now)
			)
		)
		.limit(1);

	if (!sessionRow) return null;

	const [userRow] = await db
		.select({
			id: users.id,
			email: users.email,
			status: users.status,
			firstName: profiles.firstName,
			lastName: profiles.lastName,
			displayName: profiles.displayName,
			avatarUrl: profiles.avatarUrl
		})
		.from(users)
		.leftJoin(profiles, eq(profiles.userId, users.id))
		.where(eq(users.id, sessionRow.userId))
		.limit(1);

	if (!userRow || userRow.status !== 'active') {
		return null;
	}

	const roleRows = await db
		.select({
			roleId: roles.id,
			slug: roles.slug,
			name: roles.name,
			scope: roles.scope,
			hierarchyRank: roles.hierarchyRank,
			institutionId: userRoles.institutionId
		})
		.from(userRoles)
		.innerJoin(roles, eq(roles.id, userRoles.roleId))
		.where(eq(userRoles.userId, userRow.id));

	const roleIds = roleRows.map((r) => r.roleId);
	const permissionSet = new Set<string>();

	if (roleIds.length > 0) {
		const permRows = await db
			.select({ code: permissions.code, roleId: rolePermissions.roleId })
			.from(rolePermissions)
			.innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId));

		const roleIdSet = new Set(roleIds);
		for (const p of permRows) {
			if (roleIdSet.has(p.roleId)) {
				permissionSet.add(p.code);
			}
		}
	}

	const maxRoleRank = roleRows.reduce((max, r) => Math.max(max, r.hierarchyRank), 0);

	// Touch lastSeenAt asynchronously (non-fatal)
	void db
		.update(sessions)
		.set({ lastSeenAt: now })
		.where(eq(sessions.id, sessionRow.id))
		.catch(() => {});

	return {
		user: {
			id: userRow.id,
			email: userRow.email,
			status: userRow.status,
			firstName: userRow.firstName ?? '',
			lastName: userRow.lastName ?? '',
			displayName: userRow.displayName ?? userRow.email,
			avatarUrl: userRow.avatarUrl ?? null,
			roles: roleRows.map((r) => ({
				slug: r.slug,
				name: r.name,
				scope: r.scope,
				hierarchyRank: r.hierarchyRank,
				institutionId: r.institutionId
			})),
			permissions: Array.from(permissionSet),
			maxRoleRank
		},
		session: {
			id: sessionRow.id,
			userId: sessionRow.userId,
			appScope: sessionRow.appScope,
			expiresAt: sessionRow.expiresAt
		}
	};
}

export async function revokeSessionById(sessionId: string, reason = 'logout'): Promise<void> {
	await db
		.update(sessions)
		.set({ revokedAt: new Date(), revokedReason: reason })
		.where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
}

export async function revokeAllUserSessions(userId: string, reason: string): Promise<void> {
	await db
		.update(sessions)
		.set({ revokedAt: new Date(), revokedReason: reason })
		.where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

/**
 * Creates a 60-second single-use cross-app handoff token for unrelated domain SSO.
 */
export async function issueCrossAppHandoffToken(
	userId: string,
	targetApp: 'admin' | 'teacher' | 'student'
): Promise<{ rawToken: string; expiresAt: Date }> {
	const rawToken = generateOpaqueToken();
	const tokenHash = hashOpaqueToken(rawToken);
	const expiresAt = new Date(Date.now() + HANDOFF_TTL_SECONDS * 1000);

	await db.insert(authHandoffTokens).values({
		userId,
		tokenHash,
		sourceApp: 'admin',
		targetApp,
		expiresAt
	});

	return { rawToken, expiresAt };
}
