import { fail } from '@sveltejs/kit';
import { asc, desc } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	concepts,
	mediaAssets,
	misconceptionTags,
	teachingMaterials
} from '#lib/server/db/schema';
import { PERMISSIONS, requireAdmin, requirePermission } from '#lib/server/auth/rbac';

/**
 * Strictly read-only moderation/audit view of teaching materials.
 * Admins MUST NOT create, upload, edit, or publish lecture materials — only Teachers own lecture content.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.CONTENT_READ);

	const conceptId = url.searchParams.get('conceptId') ?? '';

	const [allConcepts, allMaterials, allMedia, allMisconceptions] = await Promise.all([
		db.select().from(concepts).orderBy(asc(concepts.code)),
		db.select().from(teachingMaterials).orderBy(desc(teachingMaterials.updatedAt)).limit(100),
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

const forbiddenTeacherOnly = () =>
	fail(403, {
		error:
			'Forbidden: Administrators cannot upload, create, or publish lecture/teaching materials. Only Teachers own lecture content.'
	});

export const actions: Actions = {
	createMaterial: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenTeacherOnly();
	},
	updateStatus: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenTeacherOnly();
	},
	createMisconception: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenTeacherOnly();
	}
};
