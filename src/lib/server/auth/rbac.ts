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
	CURRICULUM_READ: 'curriculum.read',
	CURRICULUM_WRITE: 'curriculum.write',
	CURRICULUM_PUBLISH: 'curriculum.publish',
	CURRICULUM_IMPORT: 'curriculum.import',
	CONTENT_READ: 'content.read',
	CONTENT_WRITE: 'content.write',
	CONTENT_PUBLISH: 'content.publish',
	AI_READ: 'ai.read',
	AI_MANAGE: 'ai.manage',
	SETTINGS_READ: 'settings.read',
	SETTINGS_WRITE: 'settings.write',
	SETTINGS_SECURITY: 'settings.security',
	ANALYTICS_READ: 'analytics.read',
	ANALYTICS_EXPORT: 'analytics.export',
	AUDIT_READ: 'audit.read'
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionCode[]> = {
	[SYSTEM_ROLE_SLUGS.SUPER_ADMIN]: Object.values(PERMISSIONS),
	[SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.USERS_READ,
		PERMISSIONS.USERS_WRITE,
		PERMISSIONS.USERS_SUSPEND,
		PERMISSIONS.INSTITUTIONS_READ,
		PERMISSIONS.INSTITUTIONS_WRITE,
		PERMISSIONS.CURRICULUM_READ,
		PERMISSIONS.CURRICULUM_WRITE,
		PERMISSIONS.CURRICULUM_PUBLISH,
		PERMISSIONS.CURRICULUM_IMPORT,
		PERMISSIONS.CONTENT_READ,
		PERMISSIONS.CONTENT_WRITE,
		PERMISSIONS.CONTENT_PUBLISH,
		PERMISSIONS.AI_READ,
		PERMISSIONS.AI_MANAGE,
		PERMISSIONS.SETTINGS_READ,
		PERMISSIONS.SETTINGS_WRITE,
		PERMISSIONS.ANALYTICS_READ,
		PERMISSIONS.ANALYTICS_EXPORT,
		PERMISSIONS.AUDIT_READ
	],
	[SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.CURRICULUM_READ,
		PERMISSIONS.CURRICULUM_WRITE,
		PERMISSIONS.CURRICULUM_PUBLISH,
		PERMISSIONS.CURRICULUM_IMPORT,
		PERMISSIONS.CONTENT_READ,
		PERMISSIONS.CONTENT_WRITE,
		PERMISSIONS.CONTENT_PUBLISH,
		PERMISSIONS.ANALYTICS_READ
	],
	[SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN]: [
		PERMISSIONS.DASHBOARD_READ,
		PERMISSIONS.USERS_READ,
		PERMISSIONS.USERS_SUSPEND,
		PERMISSIONS.INSTITUTIONS_READ,
		PERMISSIONS.ANALYTICS_READ,
		PERMISSIONS.AUDIT_READ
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
