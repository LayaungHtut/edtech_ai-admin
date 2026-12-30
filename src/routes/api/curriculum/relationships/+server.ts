import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { conceptRelationships } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { conceptRelationshipSchema } from '#lib/schemas';
import { validateConceptRelationshipAddition } from '#lib/server/curriculum/graph';
import { jsonError } from '#lib/server/security/http';
import { recordAuditLog } from '#lib/server/audit/logger';

export const POST: RequestHandler = async ({ request, locals }) => {
	const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
	const raw = await request.json().catch(() => null);
	const parsed = conceptRelationshipSchema.safeParse(raw);
	if (!parsed.success) {
		return jsonError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid payload.', locals.correlationId);
	}

	const existing = await db.select().from(conceptRelationships);
	const check = validateConceptRelationshipAddition(
		existing.map((e) => ({
			id: e.id,
			sourceConceptId: e.sourceConceptId,
			targetConceptId: e.targetConceptId,
			relationshipType: e.relationshipType,
			strength: Number(e.strength)
		})),
		{
			sourceConceptId: parsed.data.sourceConceptId,
			targetConceptId: parsed.data.targetConceptId,
			relationshipType: parsed.data.relationshipType,
			strength: parsed.data.strength
		}
	);

	if (!check.valid) {
		return jsonError(422, 'CYCLE_OR_CONSTRAINT_ERROR', check.error ?? 'Invalid relationship.', locals.correlationId, {
			cyclePath: check.cyclePath
		});
	}

	const [created] = await db
		.insert(conceptRelationships)
		.values({
			sourceConceptId: parsed.data.sourceConceptId,
			targetConceptId: parsed.data.targetConceptId,
			relationshipType: parsed.data.relationshipType,
			strength: parsed.data.strength.toFixed(2),
			notes: parsed.data.notes ?? null,
			createdBy: actor.id
		})
		.returning();

	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'concept_relationship.created',
		resourceType: 'concept_relationship',
		resourceId: created.id,
		after: parsed.data,
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return json({ data: created }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ url, locals }) => {
	const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
	const id = url.searchParams.get('id');
	if (!id) {
		return jsonError(400, 'VALIDATION_ERROR', 'Relationship id query param is required.', locals.correlationId);
	}

	await db.delete(conceptRelationships).where(eq(conceptRelationships.id, id));
	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'concept_relationship.deleted',
		resourceType: 'concept_relationship',
		resourceId: id,
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return json({ deleted: true });
};
