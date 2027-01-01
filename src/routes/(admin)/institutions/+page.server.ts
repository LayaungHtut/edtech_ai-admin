import { fail } from '@sveltejs/kit';
import { desc, eq, sql } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { classrooms, institutionMemberships, institutions } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { createInstitutionSchema, updateInstitutionSchema } from '#lib/schemas';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, PERMISSIONS.INSTITUTIONS_READ);

	const [rows, memberCounts, classCounts] = await Promise.all([
		db.select().from(institutions).orderBy(desc(institutions.createdAt)),
		db
			.select({
				institutionId: institutionMemberships.institutionId,
				total: sql<number>`count(*)::int`
			})
			.from(institutionMemberships)
			.groupBy(institutionMemberships.institutionId),
		db
			.select({
				institutionId: classrooms.institutionId,
				total: sql<number>`count(*)::int`
			})
			.from(classrooms)
			.groupBy(classrooms.institutionId)
	]);

	const memberMap = new Map(memberCounts.map((m) => [m.institutionId, m.total]));
	const classMap = new Map(classCounts.map((c) => [c.institutionId, c.total]));

	return {
		institutions: rows.map((inst) => ({
			...inst,
			memberCount: memberMap.get(inst.id) ?? 0,
			classroomCount: classMap.get(inst.id) ?? 0
		}))
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.INSTITUTIONS_WRITE);
		const fd = await request.formData();

		const parsed = createInstitutionSchema.safeParse({
			name: fd.get('name'),
			slug: fd.get('slug'),
			type: fd.get('type'),
			country: fd.get('country') || 'US',
			timezone: fd.get('timezone') || 'UTC',
			contactEmail: fd.get('contactEmail') || ''
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid institution data.' });
		}

		let created;
		try {
			[created] = await db
				.insert(institutions)
				.values({
					name: parsed.data.name,
					slug: parsed.data.slug,
					type: parsed.data.type,
					country: parsed.data.country,
					timezone: parsed.data.timezone,
					contactEmail: parsed.data.contactEmail || null
				})
				.returning();
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505') {
				return fail(409, { error: 'An institution with this slug already exists.' });
			}
			throw err;
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'institution.created',
			resourceType: 'institution',
			resourceId: created.id,
			after: { name: created.name, slug: created.slug },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Institution "${created.name}" created.` };
	},

	update: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.INSTITUTIONS_WRITE);
		const fd = await request.formData();

		const parsed = updateInstitutionSchema.safeParse({
			id: fd.get('id'),
			name: fd.get('name'),
			slug: fd.get('slug'),
			type: fd.get('type'),
			country: fd.get('country') || 'US',
			timezone: fd.get('timezone') || 'UTC',
			contactEmail: fd.get('contactEmail') || '',
			status: fd.get('status') || 'active'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid school details.' });
		}

		const [before] = await db
			.select()
			.from(institutions)
			.where(eq(institutions.id, parsed.data.id))
			.limit(1);
		if (!before) return fail(404, { error: 'School not found.' });

		try {
			await db
				.update(institutions)
				.set({
					name: parsed.data.name,
					slug: parsed.data.slug,
					type: parsed.data.type,
					country: parsed.data.country,
					timezone: parsed.data.timezone,
					contactEmail: parsed.data.contactEmail || null,
					status: parsed.data.status,
					updatedAt: new Date()
				})
				.where(eq(institutions.id, parsed.data.id));
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505') {
				return fail(409, { error: 'Another school already uses this slug.' });
			}
			throw err;
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'institution.updated',
			resourceType: 'institution',
			resourceId: parsed.data.id,
			before: {
				name: before.name,
				slug: before.slug,
				type: before.type,
				status: before.status
			},
			after: {
				name: parsed.data.name,
				slug: parsed.data.slug,
				type: parsed.data.type,
				status: parsed.data.status
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Updated school "${parsed.data.name}".` };
	},

	toggleStatus: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.INSTITUTIONS_WRITE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const nextStatus = fd.get('status') === 'suspended' ? 'suspended' : 'active';

		await db
			.update(institutions)
			.set({ status: nextStatus, updatedAt: new Date() })
			.where(eq(institutions.id, id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'institution.status.updated',
			resourceType: 'institution',
			resourceId: id,
			after: { status: nextStatus },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Institution status updated to ${nextStatus}.` };
	}
};
