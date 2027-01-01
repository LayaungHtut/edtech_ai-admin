import { error } from '@sveltejs/kit';

export const SYSTEM_ROLE_SLUGS = {
	SUPER_ADMIN: 'super_admin',
	PLATFORM_ADMIN: 'platform_admin',
	CURRICULUM_MANAGER: 'curriculum_manager',
	SUPPORT_ADMIN: 'support_admin',
	TEACHER: 'teacher',
	STUDENT: 'student'
} as const;

export const ADMIN_ROLE_SLUGS = new Set<string>([
	SYSTEM_ROLE_SLUGS.SUPER_ADMIN,
	SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN,
	SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER,
	SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN
]);

export const ROLE_HIERARCHY_RANK: Record<string, number> = {
	[SYSTEM_ROLE_SLUGS.SUPER_ADMIN]: 100,
	[SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN]: 80,
	[SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER]: 60,
	[SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN]: 40,
	[SYSTEM_ROLE_SLUGS.TEACHER]: 20,
	[SYSTEM_ROLE_SLUGS.STUDENT]: 10
};

export const PERMISSIONS = {
	DASHBOARD_READ: 'dashboard.read',
	USERS_READ: 'users.read',
	USERS_WRITE: 'users.write',
	USERS_SUSPEND: 'users.suspend',
	ROLES_MANAGE: 'roles.manage',
	INSTITUTIONS_READ: 'institutions.read',
	INSTITUTIONS_WRITE: 'institutions.write',
	CLASSROOMS_READ: 'classrooms.read',
	CLASSROOMS_WRITE: 'classrooms.write',
	CURRICULUM_READ: 'curriculum.read',
	CURRICULUM_WRITE: 'curriculum.write',
	CURRICULUM_PUBLISH: 'curriculum.publish',
	CURRICULUM_IMPORT: 'curriculum.import',
	CONTENT_READ: 'content.read',
	CONTENT_WRITE: 'content.write',
	CONTENT_PUBLISH: 'content.publish',
	LECTURES_MANAGE: 'lectures.manage',
	AI_READ: 'ai.read',
	AI_MANAGE: 'ai.manage',
	SETTINGS_READ: 'settings.read',
	SETTINGS_WRITE: 'settings.write',
	SETTINGS_SECURITY: 'settings.security',
	ANALYTICS_READ: 'analytics.read',
	ANALYTICS_EXPORT: 'analytics.export',
	AUDIT_READ: 'audit.read',
	CHAPTER_CONFIG_READ: 'chapter_config.read',
	CHAPTER_CONFIG_WRITE: 'chapter_config.write',
	REASONING_MODEL_READ: 'reasoning_model.read',
	REASONING_MODEL_WRITE: 'reasoning_model.write',
	REASONING_PROPOSAL_CREATE: 'reasoning_proposal.create',
	REASONING_CLASSROOM_REVIEW: 'reasoning_classroom.review',
	REASONING_GLOBAL_APPROVE: 'reasoning_global.approve',
	REASONING_MODEL_PUBLISH: 'reasoning_model.publish'
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Permissions strictly reserved for the Teacher application & role.
 * Admins (including super_admin) MUST NEVER acquire lecture upload or teaching material authoring rights.
 */
export const TEACHER_ONLY_PERMISSIONS = new Set<PermissionCode>([
	PERMISSIONS.CONTENT_WRITE,
	PERMISSIONS.CONTENT_PUBLISH,
	PERMISSIONS.CURRICULUM_IMPORT,
	PERMISSIONS.LECTURES_MANAGE
]);

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionCode[]> = {
	[SYSTEM_ROLE_SLUGS.SUPER_ADMIN]: Object.values(PERMISSIONS).filter(
		(p) => !TEACHER_ONLY_PERMISSIONS.has(p)
	),
	[SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.USERS_READ,
		PERMISSIONS.USERS_WRITE,
		PERMISSIONS.USERS_SUSPEND,
		PERMISSIONS.INSTITUTIONS_READ,
		PERMISSIONS.INSTITUTIONS_WRITE,
		PERMISSIONS.CLASSROOMS_READ,
		PERMISSIONS.CLASSROOMS_WRITE,
		PERMISSIONS.CURRICULUM_READ,
		PERMISSIONS.CURRICULUM_WRITE,
		PERMISSIONS.CURRICULUM_PUBLISH,
		PERMISSIONS.CONTENT_READ,
		PERMISSIONS.AI_READ,
		PERMISSIONS.AI_MANAGE,
		PERMISSIONS.SETTINGS_READ,
		PERMISSIONS.SETTINGS_WRITE,
		PERMISSIONS.ANALYTICS_READ,
		PERMISSIONS.ANALYTICS_EXPORT,
		PERMISSIONS.AUDIT_READ,
		PERMISSIONS.CHAPTER_CONFIG_READ,
		PERMISSIONS.CHAPTER_CONFIG_WRITE,
		PERMISSIONS.REASONING_MODEL_READ,
		PERMISSIONS.REASONING_MODEL_WRITE,
		PERMISSIONS.REASONING_PROPOSAL_CREATE,
		PERMISSIONS.REASONING_CLASSROOM_REVIEW,
		PERMISSIONS.REASONING_GLOBAL_APPROVE,
		PERMISSIONS.REASONING_MODEL_PUBLISH
	],
	[SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.CLASSROOMS_READ,
		PERMISSIONS.CURRICULUM_READ,
		PERMISSIONS.CURRICULUM_WRITE,
		PERMISSIONS.CURRICULUM_PUBLISH,
		PERMISSIONS.CONTENT_READ,
		PERMISSIONS.ANALYTICS_READ,
		PERMISSIONS.CHAPTER_CONFIG_READ,
		PERMISSIONS.CHAPTER_CONFIG_WRITE,
		PERMISSIONS.REASONING_MODEL_READ,
		PERMISSIONS.REASONING_MODEL_WRITE,
		PERMISSIONS.REASONING_PROPOSAL_CREATE,
		PERMISSIONS.REASONING_CLASSROOM_REVIEW,
		PERMISSIONS.REASONING_GLOBAL_APPROVE,
		PERMISSIONS.REASONING_MODEL_PUBLISH
	],
	[SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.USERS_READ,
		PERMISSIONS.USERS_SUSPEND,
		PERMISSIONS.INSTITUTIONS_READ,
		PERMISSIONS.CLASSROOMS_READ,
		PERMISSIONS.ANALYTICS_READ,
		PERMISSIONS.AUDIT_READ,
		PERMISSIONS.CHAPTER_CONFIG_READ,
		PERMISSIONS.REASONING_MODEL_READ
	],
	[SYSTEM_ROLE_SLUGS.TEACHER]: [
		PERMISSIONS.CONTENT_READ,
		PERMISSIONS.CONTENT_WRITE,
		PERMISSIONS.CONTENT_PUBLISH,
		PERMISSIONS.CURRICULUM_IMPORT,
		PERMISSIONS.LECTURES_MANAGE,
		PERMISSIONS.REASONING_MODEL_READ,
		PERMISSIONS.REASONING_PROPOSAL_CREATE,
		PERMISSIONS.REASONING_CLASSROOM_REVIEW
	]
};

export function isAdminUser(user: App.AuthenticatedUser | null): boolean {
	if (!user || user.status !== 'active') return false;
	return user.roles.some((r) => r.scope === 'admin' || ADMIN_ROLE_SLUGS.has(r.slug));
}

export function hasPermission(
	user: App.AuthenticatedUser | null,
	permission: PermissionCode
): boolean {
	if (!isAdminUser(user) || !user) return false;
	// Hard boundary: even super_admin cannot bypass Teacher-only lecture upload/authoring restrictions
	if (TEACHER_ONLY_PERMISSIONS.has(permission)) return false;
	if (user.roles.some((r) => r.slug === SYSTEM_ROLE_SLUGS.SUPER_ADMIN)) return true;
	return user.permissions.includes(permission);
}

export function requireAdmin(locals: App.Locals): App.AuthenticatedUser {
	if (!locals.user || !locals.session) {
		error(401, { message: 'Authentication required.' });
	}
	if (!isAdminUser(locals.user)) {
		error(403, { message: 'Administrator privileges are required.' });
	}
	return locals.user;
}

export function requirePermission(
	locals: App.Locals,
	permission: PermissionCode
): App.AuthenticatedUser {
	const user = requireAdmin(locals);
	if (!hasPermission(user, permission)) {
		error(403, { message: `Missing required permission: ${permission}` });
	}
	return user;
}

/**
 * Prevents privilege escalation: an actor may only assign or revoke roles strictly below
 * their own max hierarchy rank, unless the actor is a super_admin.
 */
export function canManageRoleRank(
	actor: App.AuthenticatedUser,
	targetRoleRank: number
): { allowed: boolean; reason?: string } {
	const isSuperAdmin = actor.roles.some((r) => r.slug === SYSTEM_ROLE_SLUGS.SUPER_ADMIN);
	if (isSuperAdmin) {
		return { allowed: true };
	}
	if (targetRoleRank >= actor.maxRoleRank) {
		return {
			allowed: false,
			reason: 'Privilege escalation denied: cannot assign or modify a role equal to or above your own rank.'
		};
	}
	return { allowed: true };
}

/**
 * Enforces scoped reasoning model approval governance:
 * - Global/shared models require Admin scope + REASONING_GLOBAL_APPROVE + REASONING_MODEL_PUBLISH.
 * - Teachers may propose changes and review classroom-specific content, NEVER approve global models.
 */
export function canApproveReasoningProposal(
	actor: App.AuthenticatedUser | null,
	scope: 'global' | 'classroom'
): { allowed: boolean; reason?: string } {
	if (!actor || actor.status !== 'active') {
		return { allowed: false, reason: 'Active authenticated account required.' };
	}

	if (scope === 'global') {
		if (!isAdminUser(actor)) {
			return {
				allowed: false,
				reason: 'Only authorized administrators may approve or publish global mathematical model changes.'
			};
		}
		if (
			!hasPermission(actor, PERMISSIONS.REASONING_GLOBAL_APPROVE) ||
			!hasPermission(actor, PERMISSIONS.REASONING_MODEL_PUBLISH)
		) {
			return {
				allowed: false,
				reason: 'Missing global model approval and publication permissions.'
			};
		}
		return { allowed: true };
	}

	// Classroom-scoped review
	const hasClassroomPerm =
		hasPermission(actor, PERMISSIONS.REASONING_CLASSROOM_REVIEW) ||
		(actor.roles.some((r) => r.slug === SYSTEM_ROLE_SLUGS.TEACHER) &&
			actor.permissions.includes(PERMISSIONS.REASONING_CLASSROOM_REVIEW));

	if (!hasClassroomPerm) {
		return { allowed: false, reason: 'Missing classroom reasoning review permission.' };
	}

	return { allowed: true };
}
