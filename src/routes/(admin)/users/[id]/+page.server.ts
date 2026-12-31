import { error, fail } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	auditLogs,
	permissions,
	profiles,
	rolePermissions,
	roles,
	sessions,
	userRoles,
	users
} from '#lib/server/db/schema';
import {
	canManageRoleRank,
	hasPermission,
	PERMISSIONS,
	requirePermission,
	SYSTEM_ROLE_SLUGS
} from '#lib/server/auth/rbac';
import { generateTemporaryPassword, hashPassword } from '#lib/server/auth/password';
import { revokeAllUserSessions, revokeSessionById } from '#lib/server/auth/session';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, params }) => {
	requirePermission(locals, PERMISSIONS.USERS_READ);

	const [target] = await db
		.select({
			id: users.id,
			email: users.email,
			status: users.status,
			lastLoginAt: users.lastLoginAt,
			createdAt: users.createdAt,
			suspendedAt: users.suspendedAt,
			suspendedReason: users.suspendedReason,
			firstName: profiles.firstName,
			lastName: profiles.lastName,
			displayName: profiles.displayName,
			timezone: profiles.timezone
		})
		.from(users)
		.leftJoin(profiles, eq(profiles.userId, users.id))
		.where(eq(users.id, params.id))
		.limit(1);

	if (!target) {
		error(404, { message: 'User not found.' });
	}

	const [assignedRoles, allRoles, allPermissions, allRolePerms, activeSessions, recentAudits] =
		await Promise.all([
			db
				.select({
					assignmentId: userRoles.id,
					roleId: roles.id,
					slug: roles.slug,
					name: roles.name,
					hierarchyRank: roles.hierarchyRank,
					assignedAt: userRoles.assignedAt
				})
				.from(userRoles)
				.innerJoin(roles, eq(roles.id, userRoles.roleId))
				.where(eq(userRoles.userId, target.id)),
			db.select().from(roles).orderBy(desc(roles.hierarchyRank)),
			db.select().from(permissions),
			db.select().from(rolePermissions),
			db
				.select()
				.from(sessions)
				.where(eq(sessions.userId, target.id))
				.orderBy(desc(sessions.createdAt))
				.limit(15),
			db
				.select()
				.from(auditLogs)
				.where(eq(auditLogs.resourceId, target.id))
				.orderBy(desc(auditLogs.createdAt))
				.limit(20)
		]);

	return {
		target,
		assignedRoles,
		allRoles,
		allPermissions,
		rolePermissionKeys: allRolePerms.map((rp) => `${rp.roleId}:${rp.permissionId}`),
		canManageRoles: hasPermission(locals.user, PERMISSIONS.ROLES_MANAGE),
		activeSessions,
		recentAudits
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, locals, params }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();
		const firstName = String(fd.get('firstName') ?? '').trim();
		const lastName = String(fd.get('lastName') ?? '').trim();
		const displayName = String(fd.get('displayName') ?? '').trim();
		const timezone = String(fd.get('timezone') ?? 'UTC').trim() || 'UTC';

		if (!firstName || !lastName) {
			return fail(400, { error: 'First name and last name are required.' });
		}

		const [before] = await db
			.select()
			.from(profiles)
			.where(eq(profiles.userId, params.id))
			.limit(1);

		const effectiveDisplay = displayName || `${firstName} ${lastName}`.trim();
		if (before) {
			await db
				.update(profiles)
				.set({
					firstName,
					lastName,
					displayName: effectiveDisplay,
					timezone,
					updatedAt: new Date()
				})
				.where(eq(profiles.userId, params.id));
		} else {
			await db.insert(profiles).values({
				userId: params.id,
				firstName,
				lastName,
				displayName: effectiveDisplay,
				timezone
			});
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.profile.updated',
			resourceType: 'user',
			resourceId: params.id,
			before: before
				? { firstName: before.firstName, lastName: before.lastName, displayName: before.displayName }
				: null,
			after: { firstName, lastName, displayName: effectiveDisplay, timezone },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: 'User profile updated.' };
	},

	toggleRolePermission: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.ROLES_MANAGE);
		const fd = await request.formData();
		const roleId = String(fd.get('roleId') ?? '');
		const permissionId = String(fd.get('permissionId') ?? '');
		const grant = fd.get('grant') === 'true';

		if (!roleId || !permissionId) {
			return fail(400, { error: 'Role ID and Permission ID are required.' });
		}

		if (grant) {
			await db.insert(rolePermissions).values({ roleId, permissionId }).onConflictDoNothing();
		} else {
			await db
				.delete(rolePermissions)
				.where(
					and(
						eq(rolePermissions.roleId, roleId),
						eq(rolePermissions.permissionId, permissionId)
					)
				);
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: grant ? 'role.permission.granted' : 'role.permission.revoked',
			resourceType: 'role',
			resourceId: roleId,
			after: { permissionId, granted: grant },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Permission ${grant ? 'granted' : 'revoked'}.` };
	},

	assignRole: async ({ request, locals, params }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();
		const roleSlug = String(fd.get('roleSlug') ?? '');

		const [role] = await db.select().from(roles).where(eq(roles.slug, roleSlug)).limit(1);
		if (!role) return fail(400, { error: 'Role not found.' });

		const rankCheck = canManageRoleRank(actor, role.hierarchyRank);
		if (!rankCheck.allowed) return fail(403, { error: rankCheck.reason });

		await db
			.insert(userRoles)
			.values({ userId: params.id, roleId: role.id, assignedBy: actor.id })
			.onConflictDoNothing();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.role.assigned',
			resourceType: 'user',
			resourceId: params.id,
			after: { roleSlug: role.slug },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Assigned role ${role.name}.` };
	},

	revokeRole: async ({ request, locals, params }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();
		const assignmentId = String(fd.get('assignmentId') ?? '');

		const [row] = await db
			.select({
				id: userRoles.id,
				slug: roles.slug,
				hierarchyRank: roles.hierarchyRank
			})
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.where(and(eq(userRoles.id, assignmentId), eq(userRoles.userId, params.id)))
			.limit(1);

		if (!row) return fail(404, { error: 'Role assignment not found.' });

		const rankCheck = canManageRoleRank(actor, row.hierarchyRank);
		if (!rankCheck.allowed) return fail(403, { error: rankCheck.reason });

		// Protect last active super_admin
		if (row.slug === SYSTEM_ROLE_SLUGS.SUPER_ADMIN) {
			const allSuperAdmins = await db
				.select({ userId: userRoles.userId })
				.from(userRoles)
				.innerJoin(roles, eq(roles.id, userRoles.roleId))
				.innerJoin(users, eq(users.id, userRoles.userId))
				.where(and(eq(roles.slug, SYSTEM_ROLE_SLUGS.SUPER_ADMIN), eq(users.status, 'active')));
			if (allSuperAdmins.length <= 1) {
				return fail(400, { error: 'Cannot revoke the last active Super Admin role.' });
			}
		}

		await db.delete(userRoles).where(eq(userRoles.id, assignmentId));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.role.revoked',
			resourceType: 'user',
			resourceId: params.id,
			before: { roleSlug: row.slug },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Revoked role ${row.slug}.` };
	},

	revokeSession: async ({ request, locals, params }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_SUSPEND);
		const fd = await request.formData();
		const sessionId = String(fd.get('sessionId') ?? '');
		if (!sessionId) return fail(400, { error: 'Session ID required.' });

		await revokeSessionById(sessionId, 'admin_revoked');

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'session.revoked',
			resourceType: 'user',
			resourceId: params.id,
			metadata: { sessionId },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: 'Session revoked.' };
	},

	issueTemporaryPassword: async ({ locals, params }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);

		const [target] = await db
			.select({ id: users.id, email: users.email })
			.from(users)
			.where(eq(users.id, params.id))
			.limit(1);
		if (!target) return fail(404, { error: 'User not found.' });

		const targetRoles = await db
			.select({ hierarchyRank: roles.hierarchyRank })
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.where(eq(userRoles.userId, target.id));

		const maxTargetRank = targetRoles.reduce((m, r) => Math.max(m, r.hierarchyRank), 0);
		const rankCheck = canManageRoleRank(actor, maxTargetRank);
		if (!rankCheck.allowed) {
			return fail(403, { error: rankCheck.reason });
		}

		const tempPassword = generateTemporaryPassword(14);
		const passwordHash = await hashPassword(tempPassword);
		const now = new Date();

		await db
			.update(users)
			.set({
				passwordHash,
				mustChangePassword: true,
				failedLoginAttempts: 0,
				lockedUntil: null,
				updatedAt: now
			})
			.where(eq(users.id, target.id));

		await revokeAllUserSessions(target.id, 'temp_password_issued');

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.temp_password.issued',
			resourceType: 'user',
			resourceId: target.id,
			after: { mustChangePassword: true },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return {
			success: true,
			message: `Issued new temporary password for ${target.email}. All existing sessions were revoked.`,
			issuedTempPassword: tempPassword
		};
	}
};
