import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	assessmentQuestions,
	assessments,
	chapterAssessmentConfigs,
	chapters,
	classificationNodeLinks,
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
	sourceLocators,
	subjects,
	type ReasoningNodeChoice,
	type ReasoningNodeSourceRef
} from '#lib/server/db/schema';
import { hasPermission, PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import {
	chapterAssessmentConfigSchema,
	createReasoningModelSchema,
	proposalReviewDecisionSchema,
	upsertReasoningNodeSchema
} from '#lib/schemas';
import { executeProposalReview } from '#lib/server/reasoning/governance';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, url }) => {
	const actor = requirePermission(locals, PERMISSIONS.REASONING_MODEL_READ);

	const selectedModelId = url.searchParams.get('modelId') ?? '';

	const [
		configs,
		allChapters,
		allCurricula,
		allSubjects,
		allClassrooms,
		allAssessments,
		models,
		versions,
		proposals,
		sources,
		locators,
		rechecks,
		recentReports,
		nodeLinks
	] = await Promise.all([
		db.select().from(chapterAssessmentConfigs).orderBy(desc(chapterAssessmentConfigs.updatedAt)),
		db.select({ id: chapters.id, code: chapters.code, title: chapters.title }).from(chapters).orderBy(asc(chapters.code)),
		db.select({ id: curricula.id, code: curricula.code, name: curricula.name }).from(curricula).orderBy(asc(curricula.name)),
		db.select({ id: subjects.id, code: subjects.code, name: subjects.name }).from(subjects).orderBy(asc(subjects.name)),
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
				questionPrompt: assessmentQuestions.promptMarkdown,
				modelId: questionClassificationReports.modelId,
				modelVersionId: questionClassificationReports.modelVersionId,
				origin: questionClassificationReports.origin,
				aiProvider: questionClassificationReports.aiProvider,
				aiModelId: questionClassificationReports.aiModelId,
				coverageStatus: questionClassificationReports.coverageStatus,
				coverageExplanation: questionClassificationReports.coverageExplanation,
				appliedNodesJson: questionClassificationReports.appliedNodesJson,
				decisionPathJson: questionClassificationReports.decisionPathJson,
				workedCheckMarkdown: questionClassificationReports.workedCheckMarkdown,
				isOutdated: questionClassificationReports.isOutdated,
				outdatedReason: questionClassificationReports.outdatedReason,
				reviewState: questionClassificationReports.reviewState,
				reviewerComment: questionClassificationReports.reviewerComment,
				createdAt: questionClassificationReports.createdAt
			})
			.from(questionClassificationReports)
			.leftJoin(assessmentQuestions, eq(assessmentQuestions.id, questionClassificationReports.questionId))
			.orderBy(desc(questionClassificationReports.createdAt))
			.limit(40),
		db
			.select({
				reportId: classificationNodeLinks.reportId,
				nodeRevisionId: classificationNodeLinks.nodeRevisionId,
				stableNodeId: classificationNodeLinks.stableNodeId,
				justification: classificationNodeLinks.justification,
				questionId: questionClassificationReports.questionId,
				questionPrompt: assessmentQuestions.promptMarkdown
			})
			.from(classificationNodeLinks)
			.innerJoin(
				questionClassificationReports,
				eq(questionClassificationReports.id, classificationNodeLinks.reportId)
			)
			.leftJoin(assessmentQuestions, eq(assessmentQuestions.id, questionClassificationReports.questionId))
			.limit(200)
	]);

	const activeModelId = selectedModelId || models[0]?.id || '';
	const activeModel = models.find((m) => m.id === activeModelId) ?? null;
	const activeVersion =
		versions.find((v) => v.id === activeModel?.currentPublishedVersionId) ??
		versions.find((v) => v.modelId === activeModelId) ??
		null;
	const activeVersionId = activeVersion?.id ?? '';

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
		subjects: allSubjects,
		classrooms: allClassrooms,
		assessments: allAssessments,
		models,
		activeModelId,
		activeVersionId,
		activeVersionStatus: activeVersion?.status ?? null,
		versions,
		activeNodes,
		activeEdges,
		proposals,
		sources,
		locators,
		rechecks,
		recentReports,
		nodeLinks,
		canWriteChapterConfig: hasPermission(actor, PERMISSIONS.CHAPTER_CONFIG_WRITE),
		canWriteReasoningModel:
			hasPermission(actor, PERMISSIONS.REASONING_MODEL_WRITE) ||
			hasPermission(actor, PERMISSIONS.REASONING_MODEL_PUBLISH),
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
	},

	createModel: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.REASONING_MODEL_WRITE);
		const fd = await request.formData();

		const parsed = createReasoningModelSchema.safeParse({
			code: String(fd.get('code') ?? '').toUpperCase(),
			title: fd.get('title'),
			description: fd.get('description') || '',
			scope: fd.get('scope') || 'global',
			curriculumId: fd.get('curriculumId') || null,
			subjectId: fd.get('subjectId') || null,
			classroomId: fd.get('classroomId') || null
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid reasoning model.' });
		}

		try {
			const [createdModel] = await db
				.insert(reasoningModels)
				.values({
					code: parsed.data.code,
					title: parsed.data.title,
					description: parsed.data.description,
					scope: parsed.data.scope,
					curriculumId: parsed.data.curriculumId ?? null,
					subjectId: parsed.data.subjectId ?? null,
					classroomId: parsed.data.scope === 'classroom' ? (parsed.data.classroomId ?? null) : null,
					createdBy: actor.id
				})
				.returning();

			await db.insert(reasoningModelVersions).values({
				modelId: createdModel.id,
				versionNumber: 1,
				status: 'draft',
				changeSummary: 'Initial draft reasoning model version.',
				createdBy: actor.id
			});

			await recordAuditLog({
				actorUserId: actor.id,
				actorRole: actor.roles[0]?.slug ?? null,
				action: 'reasoning_model.created',
				resourceType: 'reasoning_model',
				resourceId: createdModel.id,
				after: { code: createdModel.code, title: createdModel.title, scope: createdModel.scope },
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});

			return {
				success: true,
				message: `Created draft reasoning model "${createdModel.code}" (v1 draft).`
			};
		} catch (err) {
			const pgCode =
				(err as { code?: string; cause?: { code?: string } })?.code ??
				(err as { cause?: { code?: string } })?.cause?.code;
			if (pgCode === '23505') {
				return fail(409, { error: 'A reasoning model with this code already exists.' });
			}
			throw err;
		}
	},

	upsertDraftNode: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.REASONING_MODEL_WRITE);
		const fd = await request.formData();

		const parsed = upsertReasoningNodeSchema.safeParse({
			modelVersionId: fd.get('modelVersionId'),
			stableNodeId: String(fd.get('stableNodeId') ?? '').toUpperCase(),
			title: fd.get('title'),
			kind: fd.get('kind'),
			definition: fd.get('definition'),
			appliesWhenText: String(fd.get('appliesWhenText') ?? ''),
			doesNotApplyWhenText: String(fd.get('doesNotApplyWhenText') ?? ''),
			recognitionPrompt: String(fd.get('recognitionPrompt') ?? '').trim() || null,
			choicesJsonText: String(fd.get('choicesJsonText') ?? '[]').trim() || '[]',
			allowsTerminalClassification: fd.get('allowsTerminalClassification') === 'on',
			sourceLocatorId: String(fd.get('sourceLocatorId') ?? '').trim() || null,
			evidenceRole: fd.get('evidenceRole') || 'definition',
			changeReason: fd.get('changeReason')
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid reasoning node payload.' });
		}

		// Strictly forbid direct mutation of published or archived model versions
		const [ver] = await db
			.select()
			.from(reasoningModelVersions)
			.where(eq(reasoningModelVersions.id, parsed.data.modelVersionId))
			.limit(1);

		if (!ver) return fail(404, { error: 'Target model version not found.' });
		if (ver.status !== 'draft') {
			return fail(409, {
				error:
					'Published model versions are immutable. Submit and approve a governed proposal to publish a new version.'
			});
		}

		let choices: ReasoningNodeChoice[] = [];
		try {
			const rawChoices = JSON.parse(parsed.data.choicesJsonText);
			if (!Array.isArray(rawChoices)) {
				return fail(400, { error: 'Choices JSON must be an array.' });
			}
			choices = rawChoices as ReasoningNodeChoice[];
		} catch {
			return fail(400, { error: 'Choices must be valid JSON.' });
		}

		const appliesWhen = parsed.data.appliesWhenText
			.split(/\r?\n/)
			.map((s) => s.trim())
			.filter(Boolean);
		const doesNotApplyWhen = parsed.data.doesNotApplyWhenText
			.split(/\r?\n/)
			.map((s) => s.trim())
			.filter(Boolean);
		const sourceRefs: ReasoningNodeSourceRef[] = parsed.data.sourceLocatorId
			? [{ sourceLocatorId: parsed.data.sourceLocatorId, evidenceRole: parsed.data.evidenceRole }]
			: [];

		const [existing] = await db
			.select()
			.from(reasoningNodeRevisions)
			.where(
				and(
					eq(reasoningNodeRevisions.modelVersionId, ver.id),
					eq(reasoningNodeRevisions.stableNodeId, parsed.data.stableNodeId)
				)
			)
			.limit(1);

		if (existing) {
			await db
				.update(reasoningNodeRevisions)
				.set({
					title: parsed.data.title,
					kind: parsed.data.kind,
					definition: parsed.data.definition,
					appliesWhenJson: appliesWhen,
					doesNotApplyWhenJson: doesNotApplyWhen,
					recognitionPrompt: parsed.data.recognitionPrompt ?? null,
					choicesJson: choices,
					allowsTerminalClassification: parsed.data.allowsTerminalClassification,
					sourceRefsJson: sourceRefs.length > 0 ? sourceRefs : existing.sourceRefsJson,
					changeReason: parsed.data.changeReason
				})
				.where(eq(reasoningNodeRevisions.id, existing.id));
		} else {
			await db.insert(reasoningNodeRevisions).values({
				stableNodeId: parsed.data.stableNodeId,
				modelVersionId: ver.id,
				revisionLabel: `v${ver.versionNumber}-draft`,
				title: parsed.data.title,
				kind: parsed.data.kind,
				definition: parsed.data.definition,
				appliesWhenJson: appliesWhen,
				doesNotApplyWhenJson: doesNotApplyWhen,
				recognitionPrompt: parsed.data.recognitionPrompt ?? null,
				choicesJson: choices,
				allowsTerminalClassification: parsed.data.allowsTerminalClassification,
				sourceRefsJson: sourceRefs,
				reviewState: 'draft',
				changeReason: parsed.data.changeReason,
				createdBy: actor.id
			});
		}

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: existing ? 'reasoning_node.draft_updated' : 'reasoning_node.draft_created',
			resourceType: 'reasoning_node_revision',
			resourceId: existing?.id ?? parsed.data.stableNodeId,
			after: {
				modelVersionId: ver.id,
				stableNodeId: parsed.data.stableNodeId,
				kind: parsed.data.kind,
				allowsTerminalClassification: parsed.data.allowsTerminalClassification
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return {
			success: true,
			message: `Saved draft node "${parsed.data.stableNodeId}" in v${ver.versionNumber}.`
		};
	}
};
