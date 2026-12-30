import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	conceptMisconceptions,
	concepts,
	contentVersions,
	mediaAssets,
	misconceptionTags,
	teachingMaterials
} from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { createTeachingMaterialSchema } from '#lib/schemas';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.CONTENT_READ);

	const conceptId = url.searchParams.get('conceptId') ?? '';

	const [allConcepts, allMaterials, allMedia, allMisconceptions] = await Promise.all([
		db.select().from(concepts).orderBy(asc(concepts.code)),
		db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.sourceScope, 'canonical'))
			.orderBy(desc(teachingMaterials.updatedAt)),
		db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(30),
		db.select().from(misconceptionTags).orderBy(asc(misconceptionTags.code))
	]);

	const selectedConceptId = conceptId || allConcepts[0]?.id || '';
	const materialsForConcept = selectedConceptId
		? allMaterials.filter((m) => m.conceptId === selectedConceptId)
		: allMaterials;

	return {
		selectedConceptId,
		concepts: allConcepts,
		materials: materialsForConcept,
		mediaAssets: allMedia,
		misconceptionTags: allMisconceptions
	};
};

export const actions: Actions = {
	createMaterial: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CONTENT_WRITE);
		const fd = await request.formData();

		const parsed = createTeachingMaterialSchema.safeParse({
			conceptId: fd.get('conceptId'),
			teachingMode: fd.get('teachingMode'),
			contentFormat: fd.get('contentFormat') || 'markdown',
			title: fd.get('title'),
			bodyMarkdown: fd.get('bodyMarkdown')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid material.' });
		}

		const [created] = await db
			.insert(teachingMaterials)
			.values({
				...parsed.data,
				sourceScope: 'canonical',
				status: 'draft',
				authorId: actor.id
			})
			.returning();

		await db.insert(contentVersions).values({
			entityType: 'teaching_material',
			entityId: created.id,
			versionNumber: 1,
			snapshotJson: {
				title: created.title,
				teachingMode: created.teachingMode,
				bodyMarkdown: created.bodyMarkdown
			},
			changeSummary: 'Initial canonical draft',
			createdBy: actor.id
		});

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'content.material.created',
			resourceType: 'teaching_material',
			resourceId: created.id,
			after: { conceptId: created.conceptId, teachingMode: created.teachingMode, title: created.title },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Added ${created.teachingMode.replace('_', ' ')} material.` };
	},

	updateStatus: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CONTENT_PUBLISH);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const status = String(fd.get('status') ?? '');

		if (!['draft', 'in_review', 'published', 'unpublished', 'archived'].includes(status)) {
			return fail(400, { error: 'Invalid status.' });
		}

		const [existing] = await db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.id, id))
			.limit(1);
		if (!existing) return fail(404, { error: 'Material not found.' });

		const nextVersion = status === 'published' ? existing.version + 1 : existing.version;
		await db
			.update(teachingMaterials)
			.set({
				status: status as typeof existing.status,
				version: nextVersion,
				reviewedBy: actor.id,
				publishedAt: status === 'published' ? new Date() : existing.publishedAt,
				updatedAt: new Date()
			})
			.where(eq(teachingMaterials.id, id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: `content.material.${status}`,
			resourceType: 'teaching_material',
			resourceId: id,
			before: { status: existing.status },
			after: { status, version: nextVersion },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Material status updated to ${status}.` };
	},

	createMisconception: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CONTENT_WRITE);
		const fd = await request.formData();
		const code = String(fd.get('code') ?? '').trim().toUpperCase();
		const name = String(fd.get('name') ?? '').trim();
		const category = String(fd.get('category') ?? 'conceptual');
		const severity = String(fd.get('severity') ?? 'medium');
		const remediationGuidance = String(fd.get('remediationGuidance') ?? '').trim();
		const conceptId = String(fd.get('conceptId') ?? '').trim();

		if (code.length < 2 || name.length < 3) {
			return fail(400, { error: 'Misconception code and name are required.' });
		}
		if (!['conceptual', 'procedural', 'computational', 'reading', 'transfer'].includes(category)) {
			return fail(400, { error: 'Invalid misconception category.' });
		}
		if (!['low', 'medium', 'high'].includes(severity)) {
			return fail(400, { error: 'Invalid severity level.' });
		}

		const [created] = await db
			.insert(misconceptionTags)
			.values({
				code,
				name,
				category: category as 'conceptual' | 'procedural' | 'computational' | 'reading' | 'transfer',
				severity: severity as 'low' | 'medium' | 'high',
				remediationGuidance: remediationGuidance || null
			})
			.onConflictDoNothing({ target: misconceptionTags.code })
			.returning();

		if (created && conceptId) {
			await db
				.insert(conceptMisconceptions)
				.values({ conceptId, misconceptionTagId: created.id })
				.onConflictDoNothing();
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'misconception_tag.created',
			resourceType: 'misconception_tag',
			resourceId: created?.id ?? null,
			after: { code, name, category, severity, conceptId: conceptId || null },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Misconception tag "${code}" saved.` };
	}
};
