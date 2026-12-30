import { describe, expect, it } from 'vitest';
import {
	canManageRoleRank,
	hasPermission,
	PERMISSIONS,
	ROLE_HIERARCHY_RANK,
	SYSTEM_ROLE_SLUGS
} from './rbac';

const makeUser = (slug: string, permissions: string[]): App.AuthenticatedUser => ({
	id: 'user-1',
	email: `${slug}@example.com`,
	status: 'active',
	displayName: slug,
	firstName: slug,
	lastName: 'User',
	avatarUrl: null,
	roles: [
		{
			slug,
			name: slug,
			scope: slug === 'teacher' || slug === 'student' ? slug : 'admin',
			hierarchyRank: ROLE_HIERARCHY_RANK[slug] ?? 10,
			institutionId: null
		}
	],
	permissions,
	maxRoleRank: ROLE_HIERARCHY_RANK[slug] ?? 10
});

describe('RBAC & privilege escalation prevention', () => {
	it('grants super_admin all permissions and allows managing any rank', () => {
		const superAdmin = makeUser(SYSTEM_ROLE_SLUGS.SUPER_ADMIN, []);
		expect(hasPermission(superAdmin, PERMISSIONS.SETTINGS_SECURITY)).toBe(true);
		expect(canManageRoleRank(superAdmin, ROLE_HIERARCHY_RANK.super_admin).allowed).toBe(true);
	});

	it('prevents platform_admin from escalating to platform_admin or super_admin', () => {
		const platformAdmin = makeUser(SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN, [PERMISSIONS.USERS_WRITE]);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.curriculum_manager).allowed).toBe(true);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.platform_admin).allowed).toBe(false);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.super_admin).allowed).toBe(false);
	});

	it('denies non-admin roles even if permissions list were populated', () => {
		const teacher = makeUser(SYSTEM_ROLE_SLUGS.TEACHER, [PERMISSIONS.USERS_READ]);
		expect(hasPermission(teacher, PERMISSIONS.USERS_READ)).toBe(false);
	});
});
