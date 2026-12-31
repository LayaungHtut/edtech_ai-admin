import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	institutionMemberships,
	institutions,
	profiles,
	roles,
	userRoles,
	users
} from '#lib/server/db/schema';
import {
	canManageRoleRank,
	PERMISSIONS,
	requirePermission,
	SYSTEM_ROLE_SLUGS
} from '#lib/server/auth/rbac';
import {
	generateTemporaryPassword,
	hashPassword,
	validatePasswordStrength
} from '#lib/server/auth/password';
import { revokeAllUserSessions } from '#lib/server/auth/session';
import { recordAuditLog } from '#lib/server/audit/logger';
import { createUserSchema, updateUserStatusSchema } from '#lib/schemas';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.USERS_READ);

	const q = url.searchParams.get('q')?.trim() ?? '';
	const status = url.searchParams.get('status')?.trim() ?? '';
	const roleSlug = url.searchParams.get('role')?.trim() ?? '';
	const sortBy = url.searchParams.get('sort') ?? 'createdAt';
	const sortDir = url.searchParams.get('dir') === 'asc' ? 'asc' : 'desc';
	const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
	const pageSize = 20;

	const conditions = [];
	if (q) {
		conditions.push(
			or(
				ilike(users.email, `%${q}%`),
				ilike(profiles.firstName, `%${q}%`),
				ilike(profiles.lastName, `%${q}%`),
				ilike(profiles.displayName, `%${q}%`)
			)
		);
	}
	if (
		status === 'active' ||
		status === 'suspended' ||
		status === 'pending_verification' ||
		status === 'deactivated'
	) {
		conditions.push(eq(users.status, status));
	}

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
	const orderColumn =
		sortBy === 'email'
			? users.email
			: sortBy === 'lastLoginAt'
				? users.lastLoginAt
				: users.createdAt;
	const orderExpr = sortDir === 'asc' ? asc(orderColumn) : desc(orderColumn);

	const [rows, [{ total }], pendingRows, allRoles, allInstitutions, allUserRoles, allMemberships] =
		await Promise.all([
			db
				.select({
					id: users.id,
					email: users.email,
					status: users.status,
					mustChangePassword: users.mustChangePassword,
					createdAt: users.createdAt,
					lastLoginAt: users.lastLoginAt,
					firstName: profiles.firstName,
					lastName: profiles.lastName,
					displayName: profiles.displayName
				})
				.from(users)
				.leftJoin(profiles, eq(profiles.userId, users.id))
				.where(whereClause)
				.orderBy(orderExpr)
				.limit(pageSize)
				.offset((page - 1) * pageSize),
			db
				.select({ total: sql<number>`count(*)::int` })
				.from(users)
				.leftJoin(profiles, eq(profiles.userId, users.id))
				.where(whereClause),
			db
				.select({
					id: users.id,
					email: users.email,
					createdAt: users.createdAt,
					firstName: profiles.firstName,
					lastName: profiles.lastName,
					displayName: profiles.displayName
				})
				.from(users)
				.leftJoin(profiles, eq(profiles.userId, users.id))
				.where(eq(users.status, 'pending_verification'))
				.orderBy(asc(users.createdAt))
				.limit(50),
			db.select().from(roles).orderBy(desc(roles.hierarchyRank)),
			db.select({ id: institutions.id, name: institutions.name }).from(institutions).orderBy(asc(institutions.name)),
			db
				.select({
					userId: userRoles.userId,
					roleSlug: roles.slug,
					roleName: roles.name,
					hierarchyRank: roles.hierarchyRank
				})
				.from(userRoles)
				.innerJoin(roles, eq(roles.id, userRoles.roleId)),
			db
				.select({
					userId: institutionMemberships.userId,
					institutionName: institutions.name
				})
				.from(institutionMemberships)
				.innerJoin(institutions, eq(institutions.id, institutionMemberships.institutionId))
		]);

	const rolesByUser = new Map<string, Array<{ slug: string; name: string; hierarchyRank: number }>>();
	for (const r of allUserRoles) {
		const list = rolesByUser.get(r.userId) ?? [];
		list.push({ slug: r.roleSlug, name: r.roleName, hierarchyRank: r.hierarchyRank });
		rolesByUser.set(r.userId, list);
	}

	const instByUser = new Map<string, string>();
	for (const m of allMemberships) {
		if (!instByUser.has(m.userId)) instByUser.set(m.userId, m.institutionName);
	}

	let enriched = rows.map((u) => ({
		...u,
		name: u.displayName || `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email,
		roles: rolesByUser.get(u.id) ?? [],
		institutionName: instByUser.get(u.id) ?? '—'
	}));

	if (roleSlug) {
		enriched = enriched.filter((u) => u.roles.some((r) => r.slug === roleSlug));
	}

	const pendingSignups = pendingRows.map((u) => ({
		...u,
		name: u.displayName || `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email,
		roles: rolesByUser.get(u.id) ?? [],
		institutionName: instByUser.get(u.id) ?? '—'
	}));

	return {
		users: enriched,
		pendingSignups,
		roles: allRoles,
		institutions: allInstitutions,
		filters: { q, status, role: roleSlug, sort: sortBy, dir: sortDir },
		pagination: {
			page,
			pageSize,
			total,
			totalPages: Math.max(1, Math.ceil(total / pageSize))
		}
	};
};

export const actions: Actions = {
	createUser: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();

		const parsed = createUserSchema.safeParse({
			email: fd.get('email'),
			password: String(fd.get('password') ?? ''),
			autoGeneratePassword: fd.get('autoGeneratePassword') === 'on',
			mustChangePassword: fd.get('mustChangePassword') !== 'off',
			firstName: fd.get('firstName'),
			lastName: fd.get('lastName'),
			displayName: fd.get('displayName') || undefined,
			roleSlug: fd.get('roleSlug'),
			institutionId: fd.get('institutionId') || null
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid user details.' });
		}

		const rawPassword =
			parsed.data.autoGeneratePassword || !parsed.data.password.trim()
				? generateTemporaryPassword(14)
				: parsed.data.password;

		const strength = validatePasswordStrength(rawPassword);
		if (!strength.valid) {
			return fail(400, { error: strength.errors.join(' ') });
		}

		const [targetRole] = await db
			.select()
			.from(roles)
			.where(eq(roles.slug, parsed.data.roleSlug))
			.limit(1);
		if (!targetRole) {
			return fail(400, { error: 'Selected role does not exist.' });
		}

		const rankCheck = canManageRoleRank(actor, targetRole.hierarchyRank);
		if (!rankCheck.allowed) {
			return fail(403, { error: rankCheck.reason });
		}

		const [existing] = await db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.email, parsed.data.email))
			.limit(1);
		if (existing) {
			return fail(409, { error: 'A user with this email already exists.' });
		}

		const now = new Date();
		const passwordHash = await hashPassword(rawPassword);

		let created: { id: string };
		try {
			const [row] = await db
				.insert(users)
				.values({
					email: parsed.data.email,
					passwordHash,
					status: 'active',
					emailVerifiedAt: now,
					approvedAt: now,
					approvedBy: actor.id,
					mustChangePassword: parsed.data.mustChangePassword
				})
				.returning({ id: users.id });
			created = row;
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505' || (err instanceof Error && err.message.includes('users_email_unique_idx'))) {
				return fail(409, { error: 'A user with this email already exists.' });
			}
			throw err;
		}

		await db.insert(profiles).values({
			userId: created.id,
			firstName: parsed.data.firstName,
			lastName: parsed.data.lastName,
			displayName:
				parsed.data.displayName || `${parsed.data.firstName} ${parsed.data.lastName}`.trim()
		});

		await db.insert(userRoles).values({
			userId: created.id,
			roleId: targetRole.id,
			institutionId: parsed.data.institutionId ?? null,
			assignedBy: actor.id
		});

		if (parsed.data.institutionId) {
			const memberRole =
				targetRole.slug === SYSTEM_ROLE_SLUGS.TEACHER
					? 'teacher'
					: targetRole.slug === SYSTEM_ROLE_SLUGS.STUDENT
						? 'student'
						: 'institution_admin';
			await db
				.insert(institutionMemberships)
				.values({
					institutionId: parsed.data.institutionId,
					userId: created.id,
					memberRole,
					status: 'active'
				})
				.onConflictDoNothing();
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.created',
			resourceType: 'user',
			resourceId: created.id,
			after: {
				email: parsed.data.email,
				role: targetRole.slug,
				mustChangePassword: parsed.data.mustChangePassword
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return {
			success: true,
			message: `${targetRole.name} account created for ${parsed.data.email}.`,
			createdCredentials: {
				email: parsed.data.email,
				temporaryPassword: rawPassword,
				roleName: targetRole.name,
				mustChangePassword: parsed.data.mustChangePassword
			}
		};
	},

	approveSignup: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();
		const userId = String(fd.get('userId') ?? '').trim();
		if (!userId) return fail(400, { error: 'User ID is required.' });

		const [target] = await db
			.select({ id: users.id, email: users.email, status: users.status })
			.from(users)
			.where(eq(users.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'User not found.' });
		if (target.status !== 'pending_verification') {
			return fail(400, { error: 'User is not pending approval.' });
		}

		const now = new Date();
		await db
			.update(users)
			.set({
				status: 'active',
				emailVerifiedAt: now,
				approvedAt: now,
				approvedBy: actor.id,
				rejectionReason: null,
				updatedAt: now
			})
			.where(eq(users.id, userId));

		await db
			.update(institutionMemberships)
			.set({ status: 'active' })
			.where(eq(institutionMemberships.userId, userId));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.signup.approved',
			resourceType: 'user',
			resourceId: userId,
			before: { status: target.status },
			after: { status: 'active', approvedBy: actor.id },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Approved signup for ${target.email}.` };
	},

	rejectSignup: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_WRITE);
		const fd = await request.formData();
		const userId = String(fd.get('userId') ?? '').trim();
		const reason = String(fd.get('reason') ?? '').trim() || 'Signup request declined by administrator';
		if (!userId) return fail(400, { error: 'User ID is required.' });

		const [target] = await db
			.select({ id: users.id, email: users.email, status: users.status })
			.from(users)
			.where(eq(users.id, userId))
			.limit(1);
		if (!target) return fail(404, { error: 'User not found.' });

		const now = new Date();
		await db
			.update(users)
			.set({
				status: 'deactivated',
				rejectionReason: reason,
				suspendedAt: now,
				suspendedReason: reason,
				updatedAt: now
			})
			.where(eq(users.id, userId));

		await revokeAllUserSessions(userId, 'signup_rejected');

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'user.signup.rejected',
			resourceType: 'user',
			resourceId: userId,
			before: { status: target.status },
			after: { status: 'deactivated', rejectionReason: reason },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Declined signup for ${target.email}.` };
	},

	toggleStatus: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.USERS_SUSPEND);
		const fd = await request.formData();
		const userId = String(fd.get('userId') ?? '');
		const parsed = updateUserStatusSchema.safeParse({
			status: fd.get('status'),
			reason: fd.get('reason') || undefined
		});

		if (!userId || !parsed.success) {
			return fail(400, { error: 'Invalid status update request.' });
		}

		if (userId === actor.id && parsed.data.status !== 'active') {
			return fail(400, { error: 'You cannot suspend or deactivate your own account.' });
		}

		const targetRoles = await db
			.select({ slug: roles.slug, hierarchyRank: roles.hierarchyRank })
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.where(eq(userRoles.userId, userId));

		const maxTargetRank = targetRoles.reduce((m, r) => Math.max(m, r.hierarchyRank), 0);
		const rankCheck = canManageRoleRank(actor, maxTargetRank);
		if (!rankCheck.allowed) {
			return fail(403, { error: rankCheck.reason });
		}

		const isSuspending = parsed.data.status !== 'active';

		// Protect the final active Super Admin from suspension or deactivation
		if (isSuspending && targetRoles.some((r) => r.slug === SYSTEM_ROLE_SLUGS.SUPER_ADMIN)) {
			const activeSuperAdmins = await db
				.select({ userId: userRoles.userId })
				.from(userRoles)
				.innerJoin(roles, eq(roles.id, userRoles.roleId))
				.innerJoin(users, eq(users.id, userRoles.userId))
				.where(and(eq(roles.slug, SYSTEM_ROLE_SLUGS.SUPER_ADMIN), eq(users.status, 'active')));
			if (activeSuperAdmins.length <= 1) {
				return fail(400, { error: 'Cannot suspend or deactivate the last active Super Admin.' });
			}
		}

		const [before] = await db
			.select({ status: users.status })
			.from(users)
			.where(eq(users.id, userId))
			.limit(1);

		await db
			.update(users)
			.set({
				status: parsed.data.status,
				suspendedAt: isSuspending ? new Date() : null,
				suspendedReason: isSuspending ? (parsed.data.reason ?? 'Administrative action') : null,
				updatedAt: new Date()
			})
			.where(eq(users.id, userId));

		if (isSuspending) {
			await revokeAllUserSessions(userId, 'account_suspended');
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: isSuspending ? 'user.suspended' : 'user.reactivated',
			resourceType: 'user',
			resourceId: userId,
			before: { status: before?.status },
			after: { status: parsed.data.status, reason: parsed.data.reason ?? null },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `User status updated to ${parsed.data.status}.` };
	}
};
