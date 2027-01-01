import { and, eq, inArray } from 'drizzle-orm';
import { getTransactionalDb } from '#lib/server/db';
import {
	classificationRecheckQueue,
	questionClassificationReports,
	reasoningModelProposals,
	reasoningModels,
	reasoningModelVersions,
	reasoningNodeRelationships,
	reasoningNodeRevisions,
	type ReasoningNodeChoice,
	type ReasoningNodeSourceRef
} from '#lib/server/db/schema';
import { canApproveReasoningProposal } from '#lib/server/auth/rbac';
import { recordAuditLog } from '#lib/server/audit/logger';

export interface ModelNodeInput {
	stableNodeId: string;
	title: string;
	kind: 'principle' | 'method' | 'condition' | 'constraint' | 'strategy';
	definition: string;
	appliesWhen: string[];
	doesNotApplyWhen: string[];
	recognitionPrompt: string | null;
	choices: ReasoningNodeChoice[];
	allowsTerminalClassification: boolean;
	sourceRefs: ReasoningNodeSourceRef[];
	changeReason: string;
}

export interface ModelEdgeInput {
	sourceStableNodeId: string;
	targetStableNodeId: string;
	relationshipType:
		| 'derived_from'
		| 'requires'
		| 'tested_by'
		| 'applies_with'
		| 'refines'
		| 'contrasts_with';
	notes?: string | null;
}

export interface ProposalValidationInput {
	actor: App.AuthenticatedUser | null;
	scope: 'global' | 'classroom';
	baseModelVersionId: string;
	currentPublishedVersionId: string | null;
	changeType:
		| 'no_change'
		| 'add_node'
		| 'revise_node'
		| 'link_nodes'
		| 'merge_nodes'
		| 'retire_node'
		| 'add_terminal_path';
	existingNodeIds: Set<string>;
	referencedTargetNodeIds: string[];
	supportingSourceLocatorId: string | null;
	requireSourceLocator: boolean;
}

export interface ProposalValidationResult {
	valid: boolean;
	staleConflict?: boolean;
	errorCode?: string;
	message?: string;
}

/**
 * Pure server-side proposal validation enforcing authorization, optimistic base-version
 * locking (stale detection), source citation requirements, and valid node references.
 */
export function validateProposalApproval(input: ProposalValidationInput): ProposalValidationResult {
	const authCheck = canApproveReasoningProposal(input.actor, input.scope);
	if (!authCheck.allowed) {
		return {
			valid: false,
			errorCode: 'FORBIDDEN',
			message: authCheck.reason ?? 'Unauthorized to approve this proposal.'
		};
	}

	if (!input.currentPublishedVersionId || input.baseModelVersionId !== input.currentPublishedVersionId) {
		return {
			valid: false,
			staleConflict: true,
			errorCode: 'STALE_BASE_VERSION',
			message:
				'Proposal base model version is stale because a newer model version has already been published. Review against the latest version.'
		};
	}

	if (input.changeType !== 'no_change' && input.requireSourceLocator && !input.supportingSourceLocatorId) {
		return {
			valid: false,
			errorCode: 'MISSING_SOURCE_LOCATOR',
			message: 'A verified supporting source locator is required before approving model changes.'
		};
	}

	for (const refId of input.referencedTargetNodeIds) {
		if (!input.existingNodeIds.has(refId)) {
			return {
				valid: false,
				errorCode: 'INVALID_NODE_REFERENCE',
				message: `Referenced node "${refId}" does not exist in the target model version.`
			};
		}
	}

	return { valid: true };
}

export interface HistoricalReportForRecheck {
	reportId: string;
	questionId: string;
	modelVersionId: string;
	appliedStableNodeIds: string[];
	decisionPathTargetNodeIds: string[];
	coverageStatus: 'represented' | 'partly_represented' | 'insufficient_information';
}

export interface RecheckImpactItem {
	reportId: string;
	questionId: string;
	reason:
		| 'direct_node_change'
		| 'dependent_path_change'
		| 'new_branch_candidate'
		| 'model_regression';
}

/**
 * Computes which historical classification reports require rechecking when a model version changes:
 * 1. Direct users of changed/retired/merged nodes.
 * 2. Dependent decision-path or transitive graph users of changed nodes.
 * 3. Formerly unrepresented/partly represented questions when a new branch or terminal path is added.
 * 4. Broader regression cases when a root recognition gate or model-wide change occurs.
 */
export function computeRecheckImpacts(params: {
	reports: HistoricalReportForRecheck[];
	changedStableNodeIds: string[];
	edges: Array<{ sourceStableNodeId: string; targetStableNodeId: string }>;
	addedNewBranchOrTerminal: boolean;
	isModelWideOrRootGateChange: boolean;
}): RecheckImpactItem[] {
	const changedSet = new Set(params.changedStableNodeIds);

	// Compute transitive dependents: any node that links to/from a changed node along directed edges
	const dependents = new Set<string>();
	const reverseAdj = new Map<string, string[]>();
	for (const e of params.edges) {
		const list = reverseAdj.get(e.targetStableNodeId) ?? [];
		list.push(e.sourceStableNodeId);
		reverseAdj.set(e.targetStableNodeId, list);
	}

	const queue = [...changedSet];
	while (queue.length > 0) {
		const curr = queue.shift()!;
		for (const parent of reverseAdj.get(curr) ?? []) {
			if (!changedSet.has(parent) && !dependents.has(parent)) {
				dependents.add(parent);
				queue.push(parent);
			}
		}
	}

	const results: RecheckImpactItem[] = [];
	const seen = new Set<string>();

	for (const report of params.reports) {
		if (report.appliedStableNodeIds.some((id) => changedSet.has(id))) {
			results.push({
				reportId: report.reportId,
				questionId: report.questionId,
				reason: 'direct_node_change'
			});
			seen.add(report.reportId);
			continue;
		}

		const touchesDependentPath =
			report.appliedStableNodeIds.some((id) => dependents.has(id)) ||
			report.decisionPathTargetNodeIds.some((id) => changedSet.has(id) || dependents.has(id));

		if (touchesDependentPath) {
			results.push({
				reportId: report.reportId,
				questionId: report.questionId,
				reason: 'dependent_path_change'
			});
			seen.add(report.reportId);
			continue;
		}

		if (
			params.addedNewBranchOrTerminal &&
			(report.coverageStatus === 'partly_represented' ||
				report.coverageStatus === 'insufficient_information')
		) {
			results.push({
				reportId: report.reportId,
				questionId: report.questionId,
				reason: 'new_branch_candidate'
			});
			seen.add(report.reportId);
			continue;
		}

		if (params.isModelWideOrRootGateChange && !seen.has(report.reportId)) {
			results.push({
				reportId: report.reportId,
				questionId: report.questionId,
				reason: 'model_regression'
			});
		}
	}

	return results;
}

/**
 * Atomically reviews a reasoning model proposal in a database transaction.
 * - Enforces scoped RBAC + base-version optimistic concurrency check.
 * - Preserves all previous model versions, node revisions, and historical reports.
 * - Marks affected reports outdated and populates classification_recheck_queue.
 */
export async function executeProposalReview(params: {
	actor: App.AuthenticatedUser;
	proposalId: string;
	decision: 'approved' | 'rejected' | 'revision_requested' | 'no_change_needed';
	reviewerComment: string;
	clientIp: string;
	userAgent: string;
	correlationId: string;
}): Promise<{ ok: boolean; status: number; message: string; publishedVersionId?: string }> {
	const txDb = getTransactionalDb();

	const outcome = await txDb.transaction(async (tx) => {
		const [proposal] = await tx
			.select()
			.from(reasoningModelProposals)
			.where(eq(reasoningModelProposals.id, params.proposalId))
			.limit(1);

		if (!proposal) {
			return { ok: false, status: 404, message: 'Proposal not found.' };
		}

		if (proposal.status !== 'pending') {
			return {
				ok: false,
				status: 409,
				message: `Proposal is already in "${proposal.status}" state and cannot be re-decided.`
			};
		}

		const authCheck = canApproveReasoningProposal(params.actor, proposal.scope);
		if (!authCheck.allowed) {
			return { ok: false, status: 403, message: authCheck.reason ?? 'Forbidden.' };
		}

		const now = new Date();

		// Non-mutating decisions preserve proposal + decision without altering approved model
		if (params.decision !== 'approved') {
			await tx
				.update(reasoningModelProposals)
				.set({
					status: params.decision,
					reviewedBy: params.actor.id,
					reviewedAt: now,
					reviewerComment: params.reviewerComment,
					updatedAt: now
				})
				.where(eq(reasoningModelProposals.id, proposal.id));

			return {
				ok: true,
				status: 200,
				message: `Proposal marked as ${params.decision.replace(/_/g, ' ')}. Published model unchanged.`
			};
		}

		const [model] = await tx
			.select()
			.from(reasoningModels)
			.where(eq(reasoningModels.id, proposal.modelId))
			.limit(1);

		if (!model) {
			return { ok: false, status: 404, message: 'Associated reasoning model not found.' };
		}

		// Optimistic concurrency / stale base version check
		if (
			!model.currentPublishedVersionId ||
			proposal.baseModelVersionId !== model.currentPublishedVersionId
		) {
			await tx
				.update(reasoningModelProposals)
				.set({
					status: 'stale_conflict',
					reviewedBy: params.actor.id,
					reviewedAt: now,
					reviewerComment: `Rejected as stale: base version no longer matches current published version. ${params.reviewerComment}`,
					updatedAt: now
				})
				.where(eq(reasoningModelProposals.id, proposal.id));

			return {
				ok: false,
				status: 409,
				message:
					'Stale approval conflict: a newer model version was already published. Proposal marked stale_conflict.'
			};
		}

		const [baseVersion] = await tx
			.select()
			.from(reasoningModelVersions)
			.where(eq(reasoningModelVersions.id, proposal.baseModelVersionId))
			.limit(1);

		if (!baseVersion) {
			return { ok: false, status: 404, message: 'Base model version not found.' };
		}

		const baseNodes = await tx
			.select()
			.from(reasoningNodeRevisions)
			.where(eq(reasoningNodeRevisions.modelVersionId, baseVersion.id));

		const baseEdges = await tx
			.select()
			.from(reasoningNodeRelationships)
			.where(eq(reasoningNodeRelationships.modelVersionId, baseVersion.id));

		const nextVersionNumber = baseVersion.versionNumber + 1;
		const [newVersion] = await tx
			.insert(reasoningModelVersions)
			.values({
				modelId: model.id,
				versionNumber: nextVersionNumber,
				parentVersionId: baseVersion.id,
				status: 'published',
				changeSummary: `${proposal.changeType}: ${proposal.mathematicalRationale.slice(0, 240)}`,
				publishedBy: params.actor.id,
				publishedAt: now,
				createdBy: params.actor.id
			})
			.returning();

		const changes = proposal.proposedChangesJson as {
			upsertNodes?: ModelNodeInput[];
			retireNodeIds?: string[];
			addEdges?: ModelEdgeInput[];
			changedStableNodeIds?: string[];
			isModelWideOrRootGateChange?: boolean;
		};

		const retiredSet = new Set(changes.retireNodeIds ?? []);
		const upsertMap = new Map((changes.upsertNodes ?? []).map((n) => [n.stableNodeId, n]));
		const changedStableNodeIds = new Set<string>(changes.changedStableNodeIds ?? []);

		// Copy surviving base nodes into the new immutable version, applying revisions
		for (const bn of baseNodes) {
			if (retiredSet.has(bn.stableNodeId)) {
				changedStableNodeIds.add(bn.stableNodeId);
				continue;
			}
			const override = upsertMap.get(bn.stableNodeId);
			if (override) {
				changedStableNodeIds.add(bn.stableNodeId);
				upsertMap.delete(bn.stableNodeId);
				await tx.insert(reasoningNodeRevisions).values({
					stableNodeId: override.stableNodeId,
					modelVersionId: newVersion.id,
					revisionLabel: `v${nextVersionNumber}`,
					title: override.title,
					kind: override.kind,
					definition: override.definition,
					appliesWhenJson: override.appliesWhen,
					doesNotApplyWhenJson: override.doesNotApplyWhen,
					recognitionPrompt: override.recognitionPrompt,
					choicesJson: override.choices,
					allowsTerminalClassification: override.allowsTerminalClassification,
					sourceRefsJson: override.sourceRefs,
					reviewState: 'approved',
					changeReason: override.changeReason || proposal.mathematicalRationale,
					reviewedBy: params.actor.id,
					reviewedAt: now,
					createdBy: params.actor.id
				});
			} else {
				await tx.insert(reasoningNodeRevisions).values({
					stableNodeId: bn.stableNodeId,
					modelVersionId: newVersion.id,
					revisionLabel: bn.revisionLabel,
					title: bn.title,
					kind: bn.kind,
					definition: bn.definition,
					appliesWhenJson: bn.appliesWhenJson,
					doesNotApplyWhenJson: bn.doesNotApplyWhenJson,
					recognitionPrompt: bn.recognitionPrompt,
					choicesJson: bn.choicesJson,
					allowsTerminalClassification: bn.allowsTerminalClassification,
					sourceRefsJson: bn.sourceRefsJson,
					reviewState: 'approved',
					changeReason: bn.changeReason,
					reviewedBy: bn.reviewedBy,
					reviewedAt: bn.reviewedAt,
					createdBy: bn.createdBy
				});
			}
		}

		// Insert newly added nodes
		for (const added of upsertMap.values()) {
			changedStableNodeIds.add(added.stableNodeId);
			await tx.insert(reasoningNodeRevisions).values({
				stableNodeId: added.stableNodeId,
				modelVersionId: newVersion.id,
				revisionLabel: `v${nextVersionNumber}`,
				title: added.title,
				kind: added.kind,
				definition: added.definition,
				appliesWhenJson: added.appliesWhen,
				doesNotApplyWhenJson: added.doesNotApplyWhen,
				recognitionPrompt: added.recognitionPrompt,
				choicesJson: added.choices,
				allowsTerminalClassification: added.allowsTerminalClassification,
				sourceRefsJson: added.sourceRefs,
				reviewState: 'approved',
				changeReason: added.changeReason || proposal.mathematicalRationale,
				reviewedBy: params.actor.id,
				reviewedAt: now,
				createdBy: params.actor.id
			});
		}

		// Copy surviving edges + add proposed edges
		const finalEdges: Array<{ sourceStableNodeId: string; targetStableNodeId: string }> = [];
		for (const be of baseEdges) {
			if (retiredSet.has(be.sourceStableNodeId) || retiredSet.has(be.targetStableNodeId)) continue;
			await tx.insert(reasoningNodeRelationships).values({
				modelVersionId: newVersion.id,
				sourceStableNodeId: be.sourceStableNodeId,
				targetStableNodeId: be.targetStableNodeId,
				relationshipType: be.relationshipType,
				notes: be.notes
			});
			finalEdges.push({
				sourceStableNodeId: be.sourceStableNodeId,
				targetStableNodeId: be.targetStableNodeId
			});
		}

		for (const ae of changes.addEdges ?? []) {
			await tx
				.insert(reasoningNodeRelationships)
				.values({
					modelVersionId: newVersion.id,
					sourceStableNodeId: ae.sourceStableNodeId,
					targetStableNodeId: ae.targetStableNodeId,
					relationshipType: ae.relationshipType,
					notes: ae.notes ?? null
				})
				.onConflictDoNothing();
			finalEdges.push({
				sourceStableNodeId: ae.sourceStableNodeId,
				targetStableNodeId: ae.targetStableNodeId
			});
		}

		// Atomic CAS update on model currentPublishedVersionId
		const updatedModels = await tx
			.update(reasoningModels)
			.set({ currentPublishedVersionId: newVersion.id, updatedAt: now })
			.where(
				and(
					eq(reasoningModels.id, model.id),
					eq(reasoningModels.currentPublishedVersionId, baseVersion.id)
				)
			)
			.returning({ id: reasoningModels.id });

		if (updatedModels.length === 0) {
			throw new Error('CONCURRENT_PUBLISH_CONFLICT');
		}

		// Mark affected historical reports outdated and enqueue rechecks without overwriting history
		const existingReports = await tx
			.select()
			.from(questionClassificationReports)
			.where(eq(questionClassificationReports.modelId, model.id));

		const impacts = computeRecheckImpacts({
			reports: existingReports.map((r) => ({
				reportId: r.id,
				questionId: r.questionId,
				modelVersionId: r.modelVersionId,
				appliedStableNodeIds: r.appliedNodesJson.map((n) => n.stableNodeId),
				decisionPathTargetNodeIds: r.decisionPathJson
					.map((s) => s.targetStableNodeId)
					.filter((v): v is string => Boolean(v)),
				coverageStatus: r.coverageStatus
			})),
			changedStableNodeIds: Array.from(changedStableNodeIds),
			edges: finalEdges,
			addedNewBranchOrTerminal:
				proposal.changeType === 'add_node' || proposal.changeType === 'add_terminal_path',
			isModelWideOrRootGateChange: Boolean(changes.isModelWideOrRootGateChange)
		});

		if (impacts.length > 0) {
			const affectedReportIds = impacts.map((i) => i.reportId);
			await tx
				.update(questionClassificationReports)
				.set({
					isOutdated: true,
					outdatedReason: `Model updated to v${nextVersionNumber} via proposal ${proposal.id}`,
					outdatedSinceVersionId: newVersion.id
				})
				.where(inArray(questionClassificationReports.id, affectedReportIds));

			await tx.insert(classificationRecheckQueue).values(
				impacts.map((i) => ({
					reportId: i.reportId,
					questionId: i.questionId,
					previousModelVersionId: baseVersion.id,
					newModelVersionId: newVersion.id,
					proposalId: proposal.id,
					recheckReason: i.reason,
					status: 'pending' as const
				}))
			);
		}

		await tx
			.update(reasoningModelProposals)
			.set({
				status: 'approved',
				reviewedBy: params.actor.id,
				reviewedAt: now,
				reviewerComment: params.reviewerComment,
				publishedVersionId: newVersion.id,
				impactSummaryJson: {
					affectedReportsCount: impacts.length,
					changedNodes: Array.from(changedStableNodeIds)
				},
				updatedAt: now
			})
			.where(eq(reasoningModelProposals.id, proposal.id));

		return {
			ok: true,
			status: 200,
			message: `Approved proposal and atomically published model v${nextVersionNumber} (${impacts.length} report(s) queued for recheck).`,
			publishedVersionId: newVersion.id
		};
	});

	if (outcome.ok) {
		await recordAuditLog({
			actorUserId: params.actor.id,
			actorRole: params.actor.roles[0]?.slug ?? null,
			action: `reasoning_proposal.${params.decision}`,
			resourceType: 'reasoning_model_proposal',
			resourceId: params.proposalId,
			after: {
				decision: params.decision,
				publishedVersionId: outcome.publishedVersionId ?? null
			},
			ipAddress: params.clientIp,
			userAgent: params.userAgent,
			correlationId: params.correlationId
		});
	}

	return outcome;
}
