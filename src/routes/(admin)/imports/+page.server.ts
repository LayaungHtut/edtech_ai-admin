import { fail } from '@sveltejs/kit';
import { desc } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { documentImports } from '#lib/server/db/schema';
import { requireAdmin } from '#lib/server/auth/rbac';

/**
 * Hard role boundary: Admins cannot upload lecture PDFs/DOCX/TXT or extract teaching materials.
 * Read-only audit history of historical imports is shown; all POST actions return 403 Forbidden.
 */
export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);

	const importsList = await db
		.select({
			id: documentImports.id,
			fileName: documentImports.fileName,
			fileExtension: documentImports.fileExtension,
			sizeBytes: documentImports.sizeBytes,
			status: documentImports.status,
			createdAt: documentImports.createdAt
		})
		.from(documentImports)
		.orderBy(desc(documentImports.createdAt))
		.limit(20);

	return {
		imports: importsList
	};
};

const forbiddenUpload = () =>
	fail(403, {
		error:
			'Forbidden: Administrators cannot upload lecture documents or extract teaching materials. Only Teachers own lecture uploads.'
	});

export const actions: Actions = {
	upload: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenUpload();
	},
	reviewItem: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenUpload();
	},
	analyzeWithAI: async ({ locals }) => {
		requireAdmin(locals);
		return forbiddenUpload();
	}
};
