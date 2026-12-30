import { createHash } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	academicLevels,
	chapters,
	concepts,
	curricula,
	documentImports,
	documentProcessingJobs,
	importReviewItems,
	learningObjectives,
	subjects,
	topics
} from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { validateImportFile } from '#lib/server/security/file-validation';
import { extractDocumentText } from '#lib/server/imports/parsers';
import { extractStructuredProposalsFromText } from '#lib/server/imports/extractor';
import { executeAITask } from '#lib/server/ai/router';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.CURRICULUM_IMPORT);

	const selectedImportId = url.searchParams.get('importId') ?? '';

	const [importsList, allCurricula, allSubjects, allLevels, allChapters, allTopics, allConcepts] =
		await Promise.all([
			db.select().from(documentImports).orderBy(desc(documentImports.createdAt)).limit(30),
			db.select({ id: curricula.id, name: curricula.name, code: curricula.code }).from(curricula),
			db.select({ id: subjects.id, name: subjects.name, code: subjects.code }).from(subjects).orderBy(asc(subjects.code)),
			db.select({ id: academicLevels.id, name: academicLevels.name, code: academicLevels.code }).from(academicLevels).orderBy(asc(academicLevels.sortOrder)),
			db.select({ id: chapters.id, code: chapters.code, title: chapters.title }).from(chapters).orderBy(asc(chapters.code)),
			db.select({ id: topics.id, code: topics.code, title: topics.title }).from(topics).orderBy(asc(topics.code)),
			db.select({ id: concepts.id, code: concepts.code, name: concepts.name }).from(concepts).orderBy(asc(concepts.code))
		]);

	const activeImportId = selectedImportId || importsList[0]?.id || '';
	const [jobs, reviewItems] = activeImportId
		? await Promise.all([
				db
					.select()
					.from(documentProcessingJobs)
					.where(eq(documentProcessingJobs.importId, activeImportId))
					.orderBy(desc(documentProcessingJobs.createdAt)),
				db
					.select()
					.from(importReviewItems)
					.where(eq(importReviewItems.importId, activeImportId))
					.orderBy(asc(importReviewItems.createdAt))
			])
		: [[], []];

	return {
		activeImportId,
		imports: importsList,
		curricula: allCurricula,
		subjects: allSubjects,
		levels: allLevels,
		chapters: allChapters,
		topics: allTopics,
		concepts: allConcepts,
		jobs,
		reviewItems
	};
};

export const actions: Actions = {
	upload: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_IMPORT);
		const fd = await request.formData();
		const file = fd.get('document');
		const targetCurriculumId = String(fd.get('targetCurriculumId') ?? '') || null;

		if (!(file instanceof File)) {
			return fail(400, { error: 'Please select a PDF, DOCX, or TXT file to upload.' });
		}

		const bytes = new Uint8Array(await file.arrayBuffer());
		const validation = validateImportFile({
			fileName: file.name,
			mimeType: file.type || 'application/octet-stream',
			bytes
		});

		if (!validation.valid || !validation.extension) {
			return fail(400, { error: validation.error ?? 'Invalid file upload.' });
		}

		const sha256Checksum = createHash('sha256').update(bytes).digest('hex');

		const [docImport] = await db
			.insert(documentImports)
			.values({
				uploadedBy: actor.id,
				targetCurriculumId,
				fileName: file.name,
				mimeType: file.type || 'application/octet-stream',
				fileExtension: validation.extension,
				sizeBytes: bytes.byteLength,
				sha256Checksum,
				status: 'extracting'
			})
			.returning();

		const [extractJob] = await db
			.insert(documentProcessingJobs)
			.values({
				importId: docImport.id,
				jobType: 'text_extraction',
				status: 'running',
				attempts: 1,
				startedAt: new Date()
			})
			.returning();

		try {
			const parsedDoc = await extractDocumentText(validation.extension, bytes);

			await db
				.update(documentProcessingJobs)
				.set({
					status: 'completed',
					progressPct: 100,
					resultPayloadJson: {
						pageCount: parsedDoc.pageCount,
						charCount: parsedDoc.text.length,
						warnings: parsedDoc.warnings
					},
					completedAt: new Date(),
					updatedAt: new Date()
				})
				.where(eq(documentProcessingJobs.id, extractJob.id));

			const [analysisJob] = await db
				.insert(documentProcessingJobs)
				.values({
					importId: docImport.id,
					jobType: 'curriculum_analysis',
					status: 'running',
					attempts: 1,
					startedAt: new Date()
				})
				.returning();

			const proposals = extractStructuredProposalsFromText(parsedDoc.text);

			if (proposals.length > 0) {
				await db.insert(importReviewItems).values(
					proposals.map((p) => ({
						importId: docImport.id,
						itemType: p.itemType,
						proposedPayloadJson: p.proposedPayload,
						sourceReference: p.sourceReference,
						confidenceScore: p.confidenceScore.toFixed(3),
						reviewStatus: 'pending' as const
					}))
				);
			}

			await db
				.update(documentProcessingJobs)
				.set({
					status: 'completed',
					progressPct: 100,
					resultPayloadJson: { proposedCount: proposals.length },
					completedAt: new Date(),
					updatedAt: new Date()
				})
				.where(eq(documentProcessingJobs.id, analysisJob.id));

			await db
				.update(documentImports)
				.set({
					extractedText: parsedDoc.text.slice(0, 100000),
					status: 'awaiting_review',
					updatedAt: new Date()
				})
				.where(eq(documentImports.id, docImport.id));

			await recordAuditLog({
				actorUserId: actor.id,
				actorRole: actor.roles[0]?.slug ?? null,
				action: 'curriculum.import.extracted',
				resourceType: 'document_import',
				resourceId: docImport.id,
				after: {
					fileName: file.name,
					extension: validation.extension,
					proposedItems: proposals.length
				},
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});

			return {
				success: true,
				message: `Extracted ${proposals.length} candidate curriculum item(s) for human review. Nothing was auto-published.`
			};
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Document parsing failed.';
			await db
				.update(documentProcessingJobs)
				.set({ status: 'failed', errorMessage: message, updatedAt: new Date() })
				.where(eq(documentProcessingJobs.id, extractJob.id));

			await db
				.update(documentImports)
				.set({ status: 'failed', errorMessage: message, updatedAt: new Date() })
				.where(eq(documentImports.id, docImport.id));

			return fail(500, { error: `Extraction failed: ${message}` });
		}
	},

	reviewItem: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_PUBLISH);
		const fd = await request.formData();
		const itemId = String(fd.get('itemId') ?? '');
		const decision = String(fd.get('decision') ?? '');
		const editedJsonStr = String(fd.get('editedPayload') ?? '').trim();
		const targetTopicId = String(fd.get('targetTopicId') ?? '').trim();
		const targetSubjectId = String(fd.get('targetSubjectId') ?? '').trim();
		const targetLevelId = String(fd.get('targetLevelId') ?? '').trim();
		const targetChapterId = String(fd.get('targetChapterId') ?? '').trim();
		const targetConceptId = String(fd.get('targetConceptId') ?? '').trim();

		if (!itemId || !['approved', 'rejected', 'published'].includes(decision)) {
			return fail(400, { error: 'Invalid review decision.' });
		}

		const [item] = await db
			.select()
			.from(importReviewItems)
			.where(eq(importReviewItems.id, itemId))
			.limit(1);
		if (!item) return fail(404, { error: 'Review item not found.' });

		let editedPayload: Record<string, unknown> | null = item.editedPayloadJson;
		if (editedJsonStr) {
			try {
				editedPayload = JSON.parse(editedJsonStr) as Record<string, unknown>;
			} catch {
				return fail(400, { error: 'Edited payload must be valid JSON.' });
			}
		}

		const effectivePayload = editedPayload ?? item.proposedPayloadJson;
		let publishedEntityId = item.publishedEntityId;

		if (decision === 'published') {
			if (item.itemType === 'concept') {
				if (!targetTopicId) {
					return fail(400, { error: 'Select a target Topic before publishing a concept.' });
				}
				const name = String(effectivePayload.name ?? 'Untitled Concept');
				const code = String(effectivePayload.code ?? `IMP-${Date.now().toString(36)}`);
				const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
				const [createdConcept] = await db
					.insert(concepts)
					.values({
						topicId: targetTopicId,
						code,
						name,
						slug,
						description: typeof effectivePayload.description === 'string' ? effectivePayload.description : '',
						difficulty: 'intermediate',
						estimatedMinutes: Number(effectivePayload.estimatedMinutes ?? 25) || 25,
						status: 'published',
						publishedAt: new Date(),
						createdBy: actor.id,
						updatedBy: actor.id
					})
					.returning({ id: concepts.id });
				publishedEntityId = createdConcept.id;
			} else if (item.itemType === 'chapter') {
				if (!targetSubjectId || !targetLevelId) {
					return fail(400, { error: 'Select a target Subject and Academic Level before publishing a chapter.' });
				}
				const [createdChapter] = await db
					.insert(chapters)
					.values({
						subjectId: targetSubjectId,
						academicLevelId: targetLevelId,
						code: String(effectivePayload.code ?? `CH-${Date.now().toString(36).slice(-4)}`),
						title: String(effectivePayload.title ?? 'Imported Chapter'),
						status: 'published'
					})
					.returning({ id: chapters.id });
				publishedEntityId = createdChapter.id;
			} else if (item.itemType === 'topic') {
				if (!targetChapterId) {
					return fail(400, { error: 'Select a target Chapter before publishing a topic.' });
				}
				const [createdTopic] = await db
					.insert(topics)
					.values({
						chapterId: targetChapterId,
						code: String(effectivePayload.code ?? `TOP-${Date.now().toString(36).slice(-4)}`),
						title: String(effectivePayload.title ?? 'Imported Topic'),
						status: 'published'
					})
					.returning({ id: topics.id });
				publishedEntityId = createdTopic.id;
			} else if (item.itemType === 'learning_objective') {
				if (!targetConceptId) {
					return fail(400, { error: 'Select a target Concept before publishing a learning objective.' });
				}
				const [createdObj] = await db
					.insert(learningObjectives)
					.values({
						conceptId: targetConceptId,
						code: `LO-${Date.now().toString(36).slice(-4).toUpperCase()}`,
						statement: String(effectivePayload.statement ?? 'Imported objective'),
						bloomLevel: 'understand'
					})
					.returning({ id: learningObjectives.id });
				publishedEntityId = createdObj.id;
			}
		}

		await db
			.update(importReviewItems)
			.set({
				editedPayloadJson: editedPayload,
				reviewStatus: decision as typeof item.reviewStatus,
				reviewedBy: actor.id,
				reviewedAt: new Date(),
				publishedEntityId,
				updatedAt: new Date()
			})
			.where(eq(importReviewItems.id, itemId));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: `curriculum.import_item.${decision}`,
			resourceType: 'import_review_item',
			resourceId: itemId,
			after: { decision, publishedEntityId },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Item marked as ${decision}.` };
	},

	analyzeWithAI: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.CURRICULUM_IMPORT);
		const fd = await request.formData();
		const importId = String(fd.get('importId') ?? '');
		if (!importId) return fail(400, { error: 'Select an import first.' });

		const [doc] = await db
			.select()
			.from(documentImports)
			.where(eq(documentImports.id, importId))
			.limit(1);
		if (!doc || !doc.extractedText) {
			return fail(404, { error: 'No extracted text found for this import.' });
		}

		try {
			const aiRes = await executeAITask({
				taskPurpose: 'curriculum_extraction',
				jsonMode: true,
				actorUserId: actor.id,
				correlationId: locals.correlationId,
				messages: [
					{
						role: 'system',
						content:
							'Extract candidate curriculum items from the provided text. Return JSON: {"items":[{"itemType":"concept"|"learning_objective"|"question","proposedPayload":{},"sourceReference":"quote"}]}. Never invent content not grounded in the text.'
					},
					{ role: 'user', content: doc.extractedText.slice(0, 12000) }
				]
			});

			const parsed = JSON.parse(aiRes.content) as {
				items?: Array<{
					itemType: 'concept' | 'learning_objective' | 'question' | 'teaching_material';
					proposedPayload: Record<string, unknown>;
					sourceReference?: string;
				}>;
			};

			const validItems = (parsed.items ?? []).filter(
				(i) =>
					['concept', 'learning_objective', 'question', 'teaching_material'].includes(i.itemType) &&
					i.proposedPayload &&
					typeof i.proposedPayload === 'object'
			);

			if (validItems.length > 0) {
				await db.insert(importReviewItems).values(
					validItems.map((i) => ({
						importId: doc.id,
						itemType: i.itemType,
						proposedPayloadJson: i.proposedPayload,
						sourceReference: i.sourceReference ?? `AI-assisted (${aiRes.provider}/${aiRes.modelId})`,
						confidenceScore: '0.800',
						reviewStatus: 'pending' as const
					}))
				);
			}

			return {
				success: true,
				message: `AI (${aiRes.provider}) staged ${validItems.length} candidate item(s) for human review. Nothing was auto-published.`
			};
		} catch (err) {
			return fail(502, {
				error: err instanceof Error ? err.message : 'AI extraction failed.'
			});
		}
	}
};
