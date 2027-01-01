import { describe, expect, it } from 'vitest';
import {
	canManageRoleRank,
	DEFAULT_ROLE_PERMISSIONS,
	hasPermission,
	PERMISSIONS,
	ROLE_HIERARCHY_RANK,
	SYSTEM_ROLE_SLUGS,
	TEACHER_ONLY_PERMISSIONS
} from './rbac';
import {
	assignClassroomMemberSchema,
	createClassroomSchema,
	updateInstitutionSchema
} from '#lib/schemas';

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

describe('RBAC, privilege escalation, and Admin vs Teacher boundary', () => {
	it('grants super_admin governance permissions (schools, classes, security) but NEVER Teacher-only lecture upload/authoring', () => {
		const superAdmin = makeUser(SYSTEM_ROLE_SLUGS.SUPER_ADMIN, Object.values(PERMISSIONS));
		expect(hasPermission(superAdmin, PERMISSIONS.SETTINGS_SECURITY)).toBe(true);
		expect(hasPermission(superAdmin, PERMISSIONS.INSTITUTIONS_WRITE)).toBe(true);
		expect(hasPermission(superAdmin, PERMISSIONS.CLASSROOMS_WRITE)).toBe(true);
		expect(canManageRoleRank(superAdmin, ROLE_HIERARCHY_RANK.super_admin).allowed).toBe(true);

		// Hard boundary: even super_admin cannot bypass Teacher-only lecture upload/authoring restrictions
		for (const teacherOnlyPerm of TEACHER_ONLY_PERMISSIONS) {
			expect(hasPermission(superAdmin, teacherOnlyPerm)).toBe(false);
		}
	});

	it('excludes lecture upload and teaching material authoring from every Admin role default permission set', () => {
		const adminRoleSlugs = [
			SYSTEM_ROLE_SLUGS.SUPER_ADMIN,
			SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN,
			SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER,
			SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN
		];

		for (const slug of adminRoleSlugs) {
			const perms = DEFAULT_ROLE_PERMISSIONS[slug] ?? [];
			expect(perms).not.toContain(PERMISSIONS.CONTENT_WRITE);
			expect(perms).not.toContain(PERMISSIONS.CONTENT_PUBLISH);
			expect(perms).not.toContain(PERMISSIONS.CURRICULUM_IMPORT);
			expect(perms).not.toContain(PERMISSIONS.LECTURES_MANAGE);
		}

		// Teacher role exclusively holds lecture upload and teaching material permissions
		const teacherPerms = DEFAULT_ROLE_PERMISSIONS[SYSTEM_ROLE_SLUGS.TEACHER] ?? [];
		expect(teacherPerms).toContain(PERMISSIONS.CONTENT_WRITE);
		expect(teacherPerms).toContain(PERMISSIONS.CONTENT_PUBLISH);
		expect(teacherPerms).toContain(PERMISSIONS.CURRICULUM_IMPORT);
		expect(teacherPerms).toContain(PERMISSIONS.LECTURES_MANAGE);
	});

	it('prevents platform_admin from escalating to platform_admin or super_admin', () => {
		const platformAdmin = makeUser(SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN, [PERMISSIONS.USERS_WRITE]);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.curriculum_manager).allowed).toBe(true);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.platform_admin).allowed).toBe(false);
		expect(canManageRoleRank(platformAdmin, ROLE_HIERARCHY_RANK.super_admin).allowed).toBe(false);
	});

	it('denies non-admin roles from Admin Console permissions', () => {
		const teacher = makeUser(SYSTEM_ROLE_SLUGS.TEACHER, [PERMISSIONS.USERS_READ]);
		expect(hasPermission(teacher, PERMISSIONS.USERS_READ)).toBe(false);
	});

	it('validates Admin school edit, class creation (with grade & subject), and teacher/student assignment schemas', () => {
		const validSchoolEdit = updateInstitutionSchema.safeParse({
			id: '11111111-1111-4111-8111-111111111111',
			name: 'Yangon STEM High School',
			slug: 'yangon-stem-high',
			type: 'school',
			country: 'MM',
			timezone: 'Asia/Yangon',
			contactEmail: 'office@yangonstem.edu',
			status: 'active'
		});
		expect(validSchoolEdit.success).toBe(true);

		const validClass = createClassroomSchema.safeParse({
			institutionId: '11111111-1111-4111-8111-111111111111',
			curriculumId: '22222222-2222-4222-8222-222222222222',
			academicLevelId: '33333333-3333-4333-8333-333333333333',
			subjectId: '44444444-4444-4444-8444-444444444444',
			name: 'Grade 12 Mathematics — Section A',
			code: 'G12-MATH-A',
			term: '2026-2027',
			status: 'active'
		});
		expect(validClass.success).toBe(true);

		const teacherAssign = assignClassroomMemberSchema.safeParse({
			classroomId: '55555555-5555-4555-8555-555555555555',
			userId: '66666666-6666-4666-8666-666666666666',
			role: 'lead_teacher'
		});
		expect(teacherAssign.success).toBe(true);

		const studentAssign = assignClassroomMemberSchema.safeParse({
			classroomId: '55555555-5555-4555-8555-555555555555',
			userId: '77777777-7777-4777-8777-777777777777',
			role: 'student'
		});
		expect(studentAssign.success).toBe(true);
	});
});
