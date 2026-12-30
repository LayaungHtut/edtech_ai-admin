import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { mediaAssets } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { jsonError } from '#lib/server/security/http';
import { recordAuditLog } from '#lib/server/audit/logger';

const saveMediaSchema = z.object({
	cloudinaryPublicId: z.string().min(2).max(255),
	secureUrl: z.string().url(),
	resourceType: z.enum(['image', 'video', 'raw']).default('image'),
	mimeType: z.string().min(3).max(120),
	fileName: z.string().min(1).max(255),
	sizeBytes: z.number().int().positive(),
	width: z.number().int().positive().optional().nullable(),
	height: z.number().int().positive().optional().nullable(),
	altText: z.string().max(300).optional().nullable(),
	conceptId: z.string().uuid().optional().nullable(),
	teachingMaterialId: z.string().uuid().optional().nullable()
});

export const POST: RequestHandler = async ({ request, locals }) => {
	const actor = requirePermission(locals, PERMISSIONS.CONTENT_WRITE);

	const raw = await request.json().catch(() => null);
	const parsed = saveMediaSchema.safeParse(raw);
	if (!parsed.success) {
		return jsonError(
			400,
			'VALIDATION_ERROR',
			parsed.error.issues[0]?.message ?? 'Invalid media asset metadata.',
			locals.correlationId
		);
	}

	const [created] = await db
		.insert(mediaAssets)
		.values({
			ownerId: actor.id,
			conceptId: parsed.data.conceptId ?? null,
			teachingMaterialId: parsed.data.teachingMaterialId ?? null,
			cloudinaryPublicId: parsed.data.cloudinaryPublicId,
			secureUrl: parsed.data.secureUrl,
			resourceType: parsed.data.resourceType,
			mimeType: parsed.data.mimeType,
			fileName: parsed.data.fileName,
			sizeBytes: parsed.data.sizeBytes,
			width: parsed.data.width ?? null,
			height: parsed.data.height ?? null,
			altText: parsed.data.altText ?? null,
			status: 'active'
		})
		.returning();

	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'media_asset.created',
		resourceType: 'media_asset',
		resourceId: created.id,
		after: { cloudinaryPublicId: created.cloudinaryPublicId, fileName: created.fileName },
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return json({ data: created }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ url, locals }) => {
	const actor = requirePermission(locals, PERMISSIONS.CONTENT_WRITE);
	const id = url.searchParams.get('id')?.trim();
	if (!id) {
		return jsonError(400, 'VALIDATION_ERROR', 'Media asset id is required.', locals.correlationId);
	}

	await db.update(mediaAssets).set({ status: 'archived' }).where(eq(mediaAssets.id, id));

	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'media_asset.archived',
		resourceType: 'media_asset',
		resourceId: id,
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return json({ ok: true });
};
