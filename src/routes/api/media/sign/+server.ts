import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { validateMediaUploadRequest } from '#lib/server/security/file-validation';
import { createSignedCloudinaryUpload } from '#lib/server/content/cloudinary';
import { jsonError } from '#lib/server/security/http';

const signRequestSchema = z.object({
	mimeType: z.string().min(3),
	sizeBytes: z.number().int().positive(),
	folder: z.string().trim().max(120).optional()
});

export const POST: RequestHandler = async ({ request, locals }) => {
	requirePermission(locals, PERMISSIONS.CONTENT_WRITE);

	const raw = await request.json().catch(() => null);
	const parsed = signRequestSchema.safeParse(raw);
	if (!parsed.success) {
		return jsonError(400, 'VALIDATION_ERROR', 'Invalid media upload sign request.', locals.correlationId);
	}

	const check = validateMediaUploadRequest({
		mimeType: parsed.data.mimeType,
		sizeBytes: parsed.data.sizeBytes
	});
	if (!check.valid) {
		return jsonError(400, 'INVALID_MEDIA', check.error ?? 'Invalid media file.', locals.correlationId);
	}

	try {
		const signed = createSignedCloudinaryUpload({
			folder: parsed.data.folder,
			resourceType: check.resourceType
		});
		return json({ data: signed });
	} catch (err) {
		return jsonError(
			503,
			'CLOUDINARY_NOT_CONFIGURED',
			err instanceof Error ? err.message : 'Cloudinary is not configured.',
			locals.correlationId
		);
	}
};
