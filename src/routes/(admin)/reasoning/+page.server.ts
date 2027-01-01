import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	assessments,
	chapterAssessmentConfigs,
	chapters,
	classificationRecheckQueue,
	classrooms,
	curricula,
	questionClassificationReports,
	reasoningModelProposals,
	reasoningModels,
	reasoningModelVersions,
	reasoningNodeRelationships,
	reasoningNodeRevisions,
	sourceDocuments,
	sourceLocators
} from '#lib/server/db/schema';
import { hasPermission, PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { chapterAssessmentConfigSchema, proposalReviewDecisionSchema } from '#lib/schemas';
import { executeProposalReview } from '#lib/server/reasoning/governance';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requirePermission(locals, PERMISSIONS.REASONING_MODEL_READ);

	const selectedModelId = url.searchParams.get('modelId') ?? '';

	const [
		configs,
		allChapters,
		allCurricula,
		allClassrooms,
		allAssessments,
		models,
		versions,
		proposals,
		sources,
		locators,
		rechecks,
		outdatedReports
	] = await Promise.all([
		db.select().from(chapterAssessmentConfigs).orderBy(desc(chapterAssessmentConfigs.updatedAt)),
		db.select({ id: chapters.id, code: chapters.code, title: chapters.title }).from(chapters).orderBy(asc(chapters.code)),
		db.select({ id: curricula.id, code: curricula.code, name: curricula.name }).from(curricula).orderBy(asc(curricula.name)),
		db.select({ id: classrooms.id, name: classrooms.name }).from(classrooms).orderBy(asc(classrooms.name)),
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				version: assessments.version,
				status: assessments.status,
				passThresholdPct: assessments.passThresholdPct
			})
			.from(assessments)
			.orderBy(asc(assessments.title)),
		db.select().from(reasoningModels).orderBy(desc(reasoningModels.updatedAt)),
		db.select().from(reasoningModelVersions).orderBy(desc(reasoningModelVersions.versionNumber)).limit(40),
		db.select().from(reasoningModelProposals).orderBy(desc(reasoningModelProposals.createdAt)).limit(50),
		db.select().from(sourceDocuments).orderBy(desc(sourceDocuments.createdAt)).limit(30),
		db.select().from(sourceLocators).orderBy(asc(sourceLocators.pdfPageIndex)).limit(60),
		db.select().from(classificationRecheckQueue).orderBy(desc(classificationRecheckQueue.createdAt)).limit(50),
		db
			.select({
				id: questionClassificationReports.id,
				questionId: questionClassificationReports.questionId,
				modelVersionId: questionClassificationReports.modelVersionId,
				coverageStatus: questionClassificationReports.coverageStatus,
				isOutdated: questionClassificationReports.isOutdated,
				outdatedReason: questionClassificationReports.outdatedReason,
				createdAt: questionClassificationReports.createdAt
			})
			.from(questionClassificationReports)
			.where(eq(questionClassificationReports.isOutdated, true))
			.orderBy(desc(questionClassificationReports.createdAt))
			.limit(40)
	]);

	const activeModelId = selectedModelId || models[0]?.id || '';
	const activeModel = models.find((m) => m.id === activeModelId) ?? null;
	const activeVersionId =
		activeModel?.currentPublishedVersionId ??
		versions.find((v) => v.modelId === activeModelId)?.id ??
		'';

	const [activeNodes, activeEdges] = activeVersionId
		? await Promise.all([
				db
					.select()
					.from(reasoningNodeRevisions)
					.where(eq(reasoningNodeRevisions.modelVersionId, activeVersionId))
					.orderBy(asc(reasoningNodeRevisions.kind), asc(reasoningNodeRevisions.stableNodeId)),
				db
					.select()
					.from(reasoningNodeRelationships)
					.where(eq(reasoningNodeRelationships.modelVersionId, activeVersionId))
			])
		: [[], []];

	return {
		configs,
		chapters: allChapters,
		curricula: allCurricula,
		classrooms: allClassrooms,
		assessments: allAssessments,
		models,
		activeModelId,
		activeVersionId,
		versions,
		activeNodes,
		activeEdges,
		proposals,
		sources,
		locators,
		rechecks,
		outdatedReports,
		canWriteChapterConfig: hasPermission(actor, PERMISSIONS.CHAPTER_CONFIG_WRITE),
		canApproveGlobalModel:
			hasPermission(actor, PERMISSIONS.REASONING_GLOBAL_APPROVE) &&
			hasPermission(actor, PERMISSIONS.REASONING_MODEL_PUBLISH)
	};
};

export const actions: Actions = {
	saveChapterConfig: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CHAPTER_CONFIG_WRITE);
		const fd = await request.formData();

		const parsed = chapterAssessmentConfigSchema.safeParse({
			chapterId: fd.get('chapterId'),
			curriculumId: fd.get('curriculumId') || null,
			classroomId: fd.get('classroomId') || null,
			foundationAssessmentId: fd.get('foundationAssessmentId'),
			foundationAssessmentVersion: fd.get('foundationAssessmentVersion') || 1,
			mazeAssessmentId: fd.get('mazeAssessmentId'),
			mazeAssessmentVersion: fd.get('mazeAssessmentVersion') || 1,
			passThresholdPct: fd.get('passThresholdPct') ? Number(fd.get('passThresholdPct')) : null,
			maxFoundationAttempts: fd.get('maxFoundationAttempts')
				? Number(fd.get('maxFoundationAttempts'))
				: null,
			retryCooldownMinutes: fd.get('retryCooldownMinutes') || 0,
			availableFrom: fd.get('availableFrom') ? String(fd.get('availableFrom')) : null,
			availableUntil: fd.get('availableUntil') ? String(fd.get('availableUntil')) : null,
			feedbackReleasePolicy: fd.get('feedbackReleasePolicy') || 'after_submission',
			foundationChangePolicy: fd.get('foundationChangePolicy') || 'preserve_existing_passes',
			classroomTransferPolicy: fd.get('classroomTransferPolicy') || 'reverify_target_classroom',
			publicationStatus: fd.get('publicationStatus') || 'draft'
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid chapter assessment configuration.'
			});
		}

		if (parsed.data.foundationAssessmentId === parsed.data.mazeAssessmentId) {
			return fail(400, {
				error: 'Foundation and Maze must reference distinct assessments.'
			});
		}

		const now = new Date();
		const [created] = await db
			.insert(chapterAssessmentConfigs)
			.values({
				chapterId: parsed.data.chapterId,
				curriculumId: parsed.data.curriculumId ?? null,
				classroomId: parsed.data.classroomId ?? null,
				foundationAssessmentId: parsed.data.foundationAssessmentId,
				foundationAssessmentVersion: parsed.data.foundationAssessmentVersion,
				mazeAssessmentId: parsed.data.mazeAssessmentId,
				mazeAssessmentVersion: parsed.data.mazeAssessmentVersion,
				passThresholdPct:
					parsed.data.passThresholdPct !== null && parsed.data.passThresholdPct !== undefined
						? parsed.data.passThresholdPct.toFixed(2)
						: null,
				maxFoundationAttempts: parsed.data.maxFoundationAttempts ?? null,
				retryCooldownMinutes: parsed.data.retryCooldownMinutes,
				availableFrom: parsed.data.availableFrom ? new Date(parsed.data.availableFrom) : null,
				availableUntil: parsed.data.availableUntil ? new Date(parsed.data.availableUntil) : null,
				feedbackReleasePolicy: parsed.data.feedbackReleasePolicy,
				foundationChangePolicy: parsed.data.foundationChangePolicy,
				classroomTransferPolicy: parsed.data.classroomTransferPolicy,
				publicationStatus: parsed.data.publicationStatus,
				publishedAt: parsed.data.publicationStatus === 'published' ? now : null,
				publishedBy: parsed.data.publicationStatus === 'published' ? actor.id : null,
				createdBy: actor.id
			})
			.returning();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'chapter_assessment_config.created',
			resourceType: 'chapter_assessment_config',
			resourceId: created.id,
			after: {
				chapterId: created.chapterId,
				foundationAssessmentId: created.foundationAssessmentId,
				mazeAssessmentId: created.mazeAssessmentId,
				passThresholdPct: created.passThresholdPct,
				publicationStatus: created.publicationStatus
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: 'Chapter Foundation & Maze configuration saved.' };
	},

	reviewProposal: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.REASONING_GLOBAL_APPROVE);
		const fd = await request.formData();

		const parsed = proposalReviewDecisionSchema.safeParse({
			proposalId: fd.get('proposalId'),
			decision: fd.get('decision'),
			reviewerComment: fd.get('reviewerComment')
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Invalid proposal review submission.'
			});
		}

		const result = await executeProposalReview({
			actor,
			proposalId: parsed.data.proposalId,
			decision: parsed.data.decision,
			reviewerComment: parsed.data.reviewerComment,
			clientIp: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		if (!result.ok) {
			return fail(result.status, { error: result.message });
		}

		return { success: true, message: result.message };
	}
};
