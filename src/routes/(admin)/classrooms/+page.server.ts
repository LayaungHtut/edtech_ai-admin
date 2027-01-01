import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	academicLevels,
	classroomMemberships,
	classrooms,
	curricula,
	institutions,
	profiles,
	roles,
	subjects,
	userRoles,
	users
} from '#lib/server/db/schema';
import {
	hasPermission,
	PERMISSIONS,
	requirePermission,
	SYSTEM_ROLE_SLUGS
} from '#lib/server/auth/rbac';
import {
	assignClassroomMemberSchema,
	createClassroomSchema,
	updateClassroomSchema
} from '#lib/schemas';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals }) => {
	const actor = requirePermission(locals, PERMISSIONS.CLASSROOMS_READ);

	const [
		allClassrooms,
		allInstitutions,
		allCurricula,
		allLevels,
		allSubjects,
		allMemberships,
		teacherAndStudentUsers
	] = await Promise.all([
		db.select().from(classrooms).orderBy(desc(classrooms.createdAt)),
		db.select({ id: institutions.id, name: institutions.name }).from(institutions).orderBy(asc(institutions.name)),
		db.select({ id: curricula.id, code: curricula.code, name: curricula.name }).from(curricula).orderBy(asc(curricula.name)),
		db.select({ id: academicLevels.id, code: academicLevels.code, name: academicLevels.name }).from(academicLevels).orderBy(asc(academicLevels.sortOrder)),
		db.select({ id: subjects.id, code: subjects.code, name: subjects.name }).from(subjects).orderBy(asc(subjects.name)),
		db
			.select({
				id: classroomMemberships.id,
				classroomId: classroomMemberships.classroomId,
				userId: classroomMemberships.userId,
				role: classroomMemberships.role,
				status: classroomMemberships.status,
				email: users.email,
				displayName: profiles.displayName
			})
			.from(classroomMemberships)
			.innerJoin(users, eq(users.id, classroomMemberships.userId))
			.leftJoin(profiles, eq(profiles.userId, users.id)),
		db
			.select({
				id: users.id,
				email: users.email,
				status: users.status,
				displayName: profiles.displayName,
				roleSlug: roles.slug
			})
			.from(users)
			.leftJoin(profiles, eq(profiles.userId, users.id))
			.innerJoin(userRoles, eq(userRoles.userId, users.id))
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.orderBy(asc(users.email))
	]);

	const teachers = teacherAndStudentUsers.filter(
		(u) => u.roleSlug === SYSTEM_ROLE_SLUGS.TEACHER && u.status === 'active'
	);
	const students = teacherAndStudentUsers.filter(
		(u) => u.roleSlug === SYSTEM_ROLE_SLUGS.STUDENT && u.status === 'active'
	);

	return {
		classrooms: allClassrooms,
		institutions: allInstitutions,
		curricula: allCurricula,
		levels: allLevels,
		subjects: allSubjects,
		memberships: allMemberships,
		teachers,
		students,
		canWriteClassrooms: hasPermission(actor, PERMISSIONS.CLASSROOMS_WRITE)
	};
};

export const actions: Actions = {
	createClassroom: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CLASSROOMS_WRITE);
		const fd = await request.formData();

		const parsed = createClassroomSchema.safeParse({
			institutionId: fd.get('institutionId'),
			curriculumId: fd.get('curriculumId') || null,
			subjectId: fd.get('subjectId') || null,
			academicLevelId: fd.get('academicLevelId') || null,
			name: fd.get('name'),
			code: fd.get('code'),
			term: fd.get('term') || '',
			status: fd.get('status') || 'active'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid class details.' });
		}

		try {
			const [created] = await db
				.insert(classrooms)
				.values({
					institutionId: parsed.data.institutionId,
					curriculumId: parsed.data.curriculumId ?? null,
					subjectId: parsed.data.subjectId ?? null,
					academicLevelId: parsed.data.academicLevelId ?? null,
					name: parsed.data.name,
					code: parsed.data.code.toUpperCase(),
					term: parsed.data.term || null,
					status: parsed.data.status,
					createdBy: actor.id
				})
				.returning();

			await recordAuditLog({
				actorUserId: actor.id,
				actorRole: actor.roles[0]?.slug ?? null,
				action: 'classroom.created',
				resourceType: 'classroom',
				resourceId: created.id,
				after: {
					name: created.name,
					code: created.code,
					institutionId: created.institutionId,
					academicLevelId: created.academicLevelId,
					subjectId: created.subjectId
				},
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});

			return { success: true, message: `Class "${created.name}" (${created.code}) created.` };
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505') {
				return fail(409, { error: 'A class with this code already exists.' });
			}
			throw err;
		}
	},

	updateClassroom: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CLASSROOMS_WRITE);
		const fd = await request.formData();

		const parsed = updateClassroomSchema.safeParse({
			id: fd.get('id'),
			institutionId: fd.get('institutionId'),
			curriculumId: fd.get('curriculumId') || null,
			subjectId: fd.get('subjectId') || null,
			academicLevelId: fd.get('academicLevelId') || null,
			name: fd.get('name'),
			code: fd.get('code'),
			term: fd.get('term') || '',
			status: fd.get('status') || 'active'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid class update.' });
		}

		const [before] = await db
			.select()
			.from(classrooms)
			.where(eq(classrooms.id, parsed.data.id))
			.limit(1);
		if (!before) return fail(404, { error: 'Class not found.' });

		try {
			await db
				.update(classrooms)
				.set({
					institutionId: parsed.data.institutionId,
					curriculumId: parsed.data.curriculumId ?? null,
					subjectId: parsed.data.subjectId ?? null,
					academicLevelId: parsed.data.academicLevelId ?? null,
					name: parsed.data.name,
					code: parsed.data.code.toUpperCase(),
					term: parsed.data.term || null,
					status: parsed.data.status,
					updatedAt: new Date()
				})
				.where(eq(classrooms.id, parsed.data.id));
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505') {
				return fail(409, { error: 'Another class already uses this code.' });
			}
			throw err;
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'classroom.updated',
			resourceType: 'classroom',
			resourceId: parsed.data.id,
			before: { name: before.name, code: before.code, status: before.status },
			after: {
				name: parsed.data.name,
				code: parsed.data.code.toUpperCase(),
				status: parsed.data.status
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Updated class "${parsed.data.name}".` };
	},

	assignMember: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CLASSROOMS_WRITE);
		const fd = await request.formData();

		const parsed = assignClassroomMemberSchema.safeParse({
			classroomId: fd.get('classroomId'),
			userId: fd.get('userId'),
			role: fd.get('role')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid class assignment.' });
		}

		const [existing] = await db
			.select()
			.from(classroomMemberships)
			.where(
				and(
					eq(classroomMemberships.classroomId, parsed.data.classroomId),
					eq(classroomMemberships.userId, parsed.data.userId)
				)
			)
			.limit(1);

		if (existing) {
			await db
				.update(classroomMemberships)
				.set({ role: parsed.data.role, status: 'active' })
				.where(eq(classroomMemberships.id, existing.id));
		} else {
			await db.insert(classroomMemberships).values({
				classroomId: parsed.data.classroomId,
				userId: parsed.data.userId,
				role: parsed.data.role,
				status: 'active'
			});
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'classroom.member.assigned',
			resourceType: 'classroom',
			resourceId: parsed.data.classroomId,
			after: { userId: parsed.data.userId, role: parsed.data.role },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Assigned ${parsed.data.role.replace('_', ' ')} to class.` };
	},

	removeMember: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CLASSROOMS_WRITE);
		const fd = await request.formData();
		const membershipId = String(fd.get('membershipId') ?? '').trim();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		if (!membershipId) return fail(400, { error: 'Membership ID is required.' });

		await db.delete(classroomMemberships).where(eq(classroomMemberships.id, membershipId));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'classroom.member.removed',
			resourceType: 'classroom',
			resourceId: classroomId || membershipId,
			before: { membershipId },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: 'Removed member from class.' };
	}
};
