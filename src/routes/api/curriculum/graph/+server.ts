import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { conceptRelationships, concepts } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { toCytoscapeElements } from '#lib/server/curriculum/graph';

export const GET: RequestHandler = async ({ locals }) => {
	requirePermission(locals, PERMISSIONS.CURRICULUM_READ);

	const [allConcepts, allEdges] = await Promise.all([
		db.select().from(concepts),
		db.select().from(conceptRelationships)
	]);

	return json(
		toCytoscapeElements(
			allConcepts.map((c) => ({
				id: c.id,
				code: c.code,
				name: c.name,
				difficulty: c.difficulty,
				status: c.status
			})),
			allEdges.map((e) => ({
				id: e.id,
				sourceConceptId: e.sourceConceptId,
				targetConceptId: e.targetConceptId,
				relationshipType: e.relationshipType,
				strength: Number(e.strength)
			}))
		)
	);
};
