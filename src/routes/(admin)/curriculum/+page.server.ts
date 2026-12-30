import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	academicLevels,
	chapters,
	conceptRelationships,
	concepts,
	contentVersions,
	curricula,
	institutions,
	learningObjectives,
	subjects,
	topics
} from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import {
	conceptRelationshipSchema,
	createAcademicLevelSchema,
	createChapterSchema,
	createConceptSchema,
	createCurriculumSchema,
	createSubjectSchema,
	createTopicSchema
} from '#lib/schemas';
import {
	toCytoscapeElements,
	validateConceptRelationshipAddition
} from '#lib/server/curriculum/graph';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.CURRICULUM_READ);

	const selectedCurriculumId = url.searchParams.get('curriculumId') ?? '';

	const [allCurricula, allInstitutions, allLevels, allSubjects, allChapters, allTopics, allConcepts, allRelationships, allObjectives] =
		await Promise.all([
			db.select().from(curricula).orderBy(desc(curricula.createdAt)),
			db.select({ id: institutions.id, name: institutions.name }).from(institutions),
			db.select().from(academicLevels).orderBy(asc(academicLevels.sortOrder)),
			db.select().from(subjects).orderBy(asc(subjects.sortOrder)),
			db.select().from(chapters).orderBy(asc(chapters.sortOrder)),
			db.select().from(topics).orderBy(asc(topics.sortOrder)),
			db.select().from(concepts).orderBy(asc(concepts.sortOrder), asc(concepts.code)),
			db.select().from(conceptRelationships),
			db.select().from(learningObjectives).orderBy(asc(learningObjectives.sortOrder))
		]);

	const activeCurriculumId = selectedCurriculumId || allCurricula[0]?.id || '';
	const filteredSubjects = activeCurriculumId
		? allSubjects.filter((s) => s.curriculumId === activeCurriculumId)
		: allSubjects;
	const subjectIds = new Set(filteredSubjects.map((s) => s.id));
	const filteredChapters = allChapters.filter((c) => subjectIds.has(c.subjectId));
	const chapterIds = new Set(filteredChapters.map((c) => c.id));
	const filteredTopics = allTopics.filter((t) => chapterIds.has(t.chapterId));
	const topicIds = new Set(filteredTopics.map((t) => t.id));
	const filteredConcepts = allConcepts.filter((c) => topicIds.has(c.topicId));
	const conceptIds = new Set(filteredConcepts.map((c) => c.id));
	const filteredEdges = allRelationships.filter(
		(e) => conceptIds.has(e.sourceConceptId) && conceptIds.has(e.targetConceptId)
	);

	const graphElements = toCytoscapeElements(
		filteredConcepts.map((c) => ({
			id: c.id,
			code: c.code,
			name: c.name,
			difficulty: c.difficulty,
			status: c.status
		})),
		filteredEdges.map((e) => ({
			id: e.id,
			sourceConceptId: e.sourceConceptId,
			targetConceptId: e.targetConceptId,
			relationshipType: e.relationshipType,
			strength: Number(e.strength)
		}))
	);

	return {
		activeCurriculumId,
		curricula: allCurricula,
		institutions: allInstitutions,
		levels: activeCurriculumId
			? allLevels.filter((l) => l.curriculumId === activeCurriculumId || !l.curriculumId)
			: allLevels,
		subjects: filteredSubjects,
		chapters: filteredChapters,
		topics: filteredTopics,
		concepts: filteredConcepts,
		relationships: filteredEdges,
		objectives: allObjectives.filter((o) => conceptIds.has(o.conceptId)),
		graphElements
	};
};

export const actions: Actions = {
	createCurriculum: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createCurriculumSchema.safeParse({
			code: fd.get('code'),
			name: fd.get('name'),
			description: fd.get('description') || undefined,
			institutionId: fd.get('institutionId') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid curriculum.' });
		}

		const [created] = await db
			.insert(curricula)
			.values({
				code: parsed.data.code,
				name: parsed.data.name,
				description: parsed.data.description ?? '',
				institutionId: parsed.data.institutionId ?? null,
				createdBy: actor.id
			})
			.returning();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'curriculum.created',
			resourceType: 'curriculum',
			resourceId: created.id,
			after: { code: created.code, name: created.name },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Curriculum "${created.name}" created.` };
	},

	updateCurriculumStatus: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_PUBLISH);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const status = String(fd.get('status') ?? '');
		if (!['draft', 'in_review', 'published', 'unpublished', 'archived'].includes(status)) {
			return fail(400, { error: 'Invalid lifecycle status.' });
		}

		const [existing] = await db.select().from(curricula).where(eq(curricula.id, id)).limit(1);
		if (!existing) return fail(404, { error: 'Curriculum not found.' });

		const nextVersion = status === 'published' ? existing.version + 1 : existing.version;
		await db
			.update(curricula)
			.set({
				status: status as typeof existing.status,
				version: nextVersion,
				publishedAt: status === 'published' ? new Date() : existing.publishedAt,
				publishedBy: status === 'published' ? actor.id : existing.publishedBy,
				updatedAt: new Date()
			})
			.where(eq(curricula.id, id));

		if (status === 'published') {
			await db
				.insert(contentVersions)
				.values({
					entityType: 'curriculum',
					entityId: id,
					versionNumber: nextVersion,
					snapshotJson: { code: existing.code, name: existing.name, status },
					changeSummary: `Published version ${nextVersion}`,
					createdBy: actor.id
				})
				.onConflictDoNothing();
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: `curriculum.${status}`,
			resourceType: 'curriculum',
			resourceId: id,
			before: { status: existing.status, version: existing.version },
			after: { status, version: nextVersion },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Curriculum status changed to ${status}.` };
	},

	createSubject: async ({ request, locals }) => {
		requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createSubjectSchema.safeParse({
			curriculumId: fd.get('curriculumId'),
			code: fd.get('code'),
			name: fd.get('name'),
			description: fd.get('description') || undefined,
			colorHex: fd.get('colorHex') || '#4F46E5'
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid subject.' });

		await db.insert(subjects).values(parsed.data);
		return { success: true, message: `Subject "${parsed.data.name}" created.` };
	},

	createLevel: async ({ request, locals }) => {
		requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createAcademicLevelSchema.safeParse({
			curriculumId: fd.get('curriculumId'),
			code: fd.get('code'),
			name: fd.get('name'),
			sortOrder: fd.get('sortOrder') || 0
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid level.' });

		await db.insert(academicLevels).values(parsed.data);
		return { success: true, message: `Academic level "${parsed.data.name}" added.` };
	},

	createChapter: async ({ request, locals }) => {
		requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createChapterSchema.safeParse({
			subjectId: fd.get('subjectId'),
			academicLevelId: fd.get('academicLevelId'),
			code: fd.get('code'),
			title: fd.get('title'),
			description: fd.get('description') || undefined,
			sortOrder: fd.get('sortOrder') || 0
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid chapter.' });

		await db.insert(chapters).values(parsed.data);
		return { success: true, message: `Chapter "${parsed.data.title}" added.` };
	},

	createTopic: async ({ request, locals }) => {
		requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createTopicSchema.safeParse({
			chapterId: fd.get('chapterId'),
			code: fd.get('code'),
			title: fd.get('title'),
			description: fd.get('description') || undefined,
			sortOrder: fd.get('sortOrder') || 0
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid topic.' });

		await db.insert(topics).values(parsed.data);
		return { success: true, message: `Topic "${parsed.data.title}" added.` };
	},

	createConcept: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = createConceptSchema.safeParse({
			topicId: fd.get('topicId'),
			code: fd.get('code'),
			name: fd.get('name'),
			description: fd.get('description') || undefined,
			difficulty: fd.get('difficulty') || 'intermediate',
			estimatedMinutes: fd.get('estimatedMinutes') || 30
		});
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid concept.' });

		const slug = parsed.data.name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/(^-|-$)/g, '');

		const [created] = await db
			.insert(concepts)
			.values({
				...parsed.data,
				slug: `${slug}-${Date.now().toString(36)}`,
				createdBy: actor.id,
				updatedBy: actor.id
			})
			.returning();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'concept.created',
			resourceType: 'concept',
			resourceId: created.id,
			after: { code: created.code, name: created.name },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Concept "${created.name}" created.` };
	},

	updateConcept: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const name = String(fd.get('name') ?? '').trim();
		const description = String(fd.get('description') ?? '').trim();
		const difficulty = String(fd.get('difficulty') ?? 'intermediate');
		const estimatedMinutes = Math.max(5, Math.min(300, Number(fd.get('estimatedMinutes') ?? 30) || 30));

		if (!id || name.length < 2) {
			return fail(400, { error: 'Concept ID and valid name are required.' });
		}
		if (!['foundational', 'intermediate', 'advanced', 'mastery'].includes(difficulty)) {
			return fail(400, { error: 'Invalid difficulty level.' });
		}

		const [existing] = await db.select().from(concepts).where(eq(concepts.id, id)).limit(1);
		if (!existing) return fail(404, { error: 'Concept not found.' });

		await db
			.update(concepts)
			.set({
				name,
				description,
				difficulty: difficulty as typeof existing.difficulty,
				estimatedMinutes,
				updatedBy: actor.id,
				updatedAt: new Date()
			})
			.where(eq(concepts.id, id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'concept.updated',
			resourceType: 'concept',
			resourceId: id,
			before: { name: existing.name, difficulty: existing.difficulty, estimatedMinutes: existing.estimatedMinutes },
			after: { name, difficulty, estimatedMinutes },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Updated concept "${name}".` };
	},

	updateConceptStatus: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_PUBLISH);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const status = String(fd.get('status') ?? '');

		if (!['draft', 'in_review', 'published', 'unpublished', 'archived'].includes(status)) {
			return fail(400, { error: 'Invalid concept status.' });
		}

		const [existing] = await db.select().from(concepts).where(eq(concepts.id, id)).limit(1);
		if (!existing) return fail(404, { error: 'Concept not found.' });

		const nextVersion = status === 'published' ? existing.version + 1 : existing.version;
		await db
			.update(concepts)
			.set({
				status: status as typeof existing.status,
				version: nextVersion,
				publishedAt: status === 'published' ? new Date() : existing.publishedAt,
				updatedBy: actor.id,
				updatedAt: new Date()
			})
			.where(eq(concepts.id, id));

		if (status === 'published') {
			await db
				.insert(contentVersions)
				.values({
					entityType: 'concept',
					entityId: id,
					versionNumber: nextVersion,
					snapshotJson: { code: existing.code, name: existing.name, description: existing.description, status },
					changeSummary: `Published concept v${nextVersion}`,
					createdBy: actor.id
				})
				.onConflictDoNothing();
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: `concept.${status}`,
			resourceType: 'concept',
			resourceId: id,
			before: { status: existing.status, version: existing.version },
			after: { status, version: nextVersion },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Concept marked ${status}.` };
	},

	addObjective: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const conceptId = String(fd.get('conceptId') ?? '');
		const code = String(fd.get('code') ?? '').trim() || `LO-${Date.now().toString(36).slice(-4).toUpperCase()}`;
		const statement = String(fd.get('statement') ?? '').trim();
		const bloomLevel = String(fd.get('bloomLevel') ?? 'understand');

		if (!conceptId || statement.length < 4) {
			return fail(400, { error: 'Concept and learning objective statement are required.' });
		}
		if (!['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'].includes(bloomLevel)) {
			return fail(400, { error: 'Invalid Bloom taxonomy level.' });
		}

		const [created] = await db
			.insert(learningObjectives)
			.values({
				conceptId,
				code,
				statement,
				bloomLevel: bloomLevel as 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create'
			})
			.returning();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'learning_objective.created',
			resourceType: 'learning_objective',
			resourceId: created.id,
			after: { conceptId, code, bloomLevel },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: 'Learning objective added.' };
	},

	deleteObjective: async ({ request, locals }) => {
		requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Objective ID required.' });
		await db.delete(learningObjectives).where(eq(learningObjectives.id, id));
		return { success: true, message: 'Learning objective removed.' };
	},

	addRelationship: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const parsed = conceptRelationshipSchema.safeParse({
			sourceConceptId: fd.get('sourceConceptId'),
			targetConceptId: fd.get('targetConceptId'),
			relationshipType: fd.get('relationshipType'),
			strength: fd.get('strength') || 1,
			notes: fd.get('notes') || undefined
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid relationship.' });
		}

		const existing = await db.select().from(conceptRelationships);
		const validation = validateConceptRelationshipAddition(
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

		if (!validation.valid) {
			return fail(422, {
				error: validation.error ?? 'Relationship validation failed.',
				cyclePath: validation.cyclePath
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

		return { success: true, message: `Added ${parsed.data.relationshipType} relationship.` };
	},

	deleteRelationship: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_WRITE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Relationship ID required.' });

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

		return { success: true, message: 'Relationship removed.' };
	}
};
