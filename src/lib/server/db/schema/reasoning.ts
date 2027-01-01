import {
	pgTable,
	pgEnum,
	uuid,
	text,
	integer,
	boolean,
	timestamp,
	jsonb,
	index,
	uniqueIndex,
	primaryKey
} from 'drizzle-orm/pg-core';
import { users } from './identity';
import { curricula, subjects } from './academic';
import { classrooms } from './classroom';
import { assessmentQuestionRevisions, assessmentQuestions } from './assessment';
import { aiProviderEnum, aiUsageLogs, sourceLocators } from './platform';

export const reasoningModelScopeEnum = pgEnum('reasoning_model_scope', ['global', 'classroom']);

export const reasoningModelVersionStatusEnum = pgEnum('reasoning_model_version_status', [
	'draft',
	'published',
	'archived'
]);

export const reasoningNodeKindEnum = pgEnum('reasoning_node_kind', [
	'principle',
	'method',
	'condition',
	'constraint',
	'strategy'
]);

export const reasoningNodeReviewStateEnum = pgEnum('reasoning_node_review_state', [
	'draft',
	'proposed',
	'approved',
	'rejected',
	'superseded'
]);

export const reasoningEdgeTypeEnum = pgEnum('reasoning_edge_type', [
	'derived_from',
	'requires',
	'tested_by',
	'applies_with',
	'refines',
	'contrasts_with'
]);

export const classificationCoverageEnum = pgEnum('classification_coverage', [
	'represented',
	'partly_represented',
	'insufficient_information'
]);

export const classificationOriginEnum = pgEnum('classification_origin', [
	'ai_generated',
	'manually_verified',
	'human_authored'
]);

export const proposalChangeTypeEnum = pgEnum('proposal_change_type', [
	'no_change',
	'add_node',
	'revise_node',
	'link_nodes',
	'merge_nodes',
	'retire_node',
	'add_terminal_path'
]);

export const proposalStatusEnum = pgEnum('proposal_status', [
	'pending',
	'approved',
	'rejected',
	'revision_requested',
	'no_change_needed',
	'stale_conflict'
]);

export const recheckReasonEnum = pgEnum('recheck_reason', [
	'direct_node_change',
	'dependent_path_change',
	'new_branch_candidate',
	'model_regression'
]);

export const recheckStatusEnum = pgEnum('recheck_status', [
	'pending',
	'in_progress',
	'completed',
	'dismissed'
]);

export interface ReasoningNodeChoice {
	choiceId: string;
	label: string;
	requiredEvidence: string;
	targetStableNodeId: string | null;
	isTerminal: boolean;
}

export interface ReasoningNodeSourceRef {
	sourceLocatorId: string;
	evidenceRole: 'definition' | 'application_example' | 'teacher_extension';
}

export interface ExtractedConditionItem {
	statement: string;
	category: 'stated_fact' | 'assumption' | 'unresolved_ambiguity';
	sourceLocatorId?: string | null;
}

export interface AppliedNodeReference {
	stableNodeId: string;
	nodeRevisionId: string;
	kind: 'principle' | 'method' | 'condition' | 'constraint' | 'strategy';
	justification: string;
	sourceLocatorId?: string | null;
}

export interface DecisionPathStep {
	recognitionPrompt: string;
	chosenOption: string;
	supportingCondition: string;
	targetStableNodeId: string | null;
	isTerminal: boolean;
}

export const reasoningModels = pgTable(
	'reasoning_models',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		code: text('code').notNull(),
		title: text('title').notNull(),
		description: text('description').notNull().default(''),
		scope: reasoningModelScopeEnum('scope').notNull().default('global'),
		curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
		subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		currentPublishedVersionId: uuid('current_published_version_id'),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('reasoning_models_code_uq').on(table.code),
		index('reasoning_models_scope_idx').on(table.scope, table.classroomId)
	]
);

export const reasoningModelVersions = pgTable(
	'reasoning_model_versions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		modelId: uuid('model_id')
			.notNull()
			.references(() => reasoningModels.id, { onDelete: 'cascade' }),
		versionNumber: integer('version_number').notNull(),
		parentVersionId: uuid('parent_version_id'),
		status: reasoningModelVersionStatusEnum('status').notNull().default('draft'),
		changeSummary: text('change_summary').notNull().default(''),
		publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('reasoning_model_versions_model_num_uq').on(table.modelId, table.versionNumber),
		index('reasoning_model_versions_status_idx').on(table.modelId, table.status)
	]
);

/**
 * Common reusable mathematical knowledge node template.
 * Semantic kinds (principle, method, condition, constraint, strategy) are NOT sequential display layers.
 */
export const reasoningNodeRevisions = pgTable(
	'reasoning_node_revisions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		stableNodeId: text('stable_node_id').notNull(),
		modelVersionId: uuid('model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'cascade' }),
		revisionLabel: text('revision_label').notNull(),
		title: text('title').notNull(),
		kind: reasoningNodeKindEnum('kind').notNull(),
		definition: text('definition').notNull(),
		appliesWhenJson: jsonb('applies_when_json').$type<string[]>().default([]).notNull(),
		doesNotApplyWhenJson: jsonb('does_not_apply_when_json').$type<string[]>().default([]).notNull(),
		recognitionPrompt: text('recognition_prompt'),
		choicesJson: jsonb('choices_json').$type<ReasoningNodeChoice[]>().default([]).notNull(),
		allowsTerminalClassification: boolean('allows_terminal_classification')
			.notNull()
			.default(false),
		sourceRefsJson: jsonb('source_refs_json').$type<ReasoningNodeSourceRef[]>().default([]).notNull(),
		reviewState: reasoningNodeReviewStateEnum('review_state').notNull().default('draft'),
		changeReason: text('change_reason').notNull().default(''),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('reasoning_node_revisions_ver_stable_uq').on(
			table.modelVersionId,
			table.stableNodeId
		),
		index('reasoning_node_revisions_stable_idx').on(table.stableNodeId),
		index('reasoning_node_revisions_kind_idx').on(table.modelVersionId, table.kind)
	]
);

export const reasoningNodeRelationships = pgTable(
	'reasoning_node_relationships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		modelVersionId: uuid('model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'cascade' }),
		sourceStableNodeId: text('source_stable_node_id').notNull(),
		targetStableNodeId: text('target_stable_node_id').notNull(),
		relationshipType: reasoningEdgeTypeEnum('relationship_type').notNull(),
		notes: text('notes'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('reasoning_node_rel_uq').on(
			table.modelVersionId,
			table.sourceStableNodeId,
			table.targetStableNodeId,
			table.relationshipType
		),
		index('reasoning_node_rel_target_idx').on(table.modelVersionId, table.targetStableNodeId)
	]
);

/**
 * Standardized historical classification report tied to exact question revision and model version.
 * Never silently overwritten when a new model version is published; instead marked isOutdated = true.
 */
export const questionClassificationReports = pgTable(
	'question_classification_reports',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'restrict' }),
		questionRevisionId: uuid('question_revision_id')
			.notNull()
			.references(() => assessmentQuestionRevisions.id, { onDelete: 'restrict' }),
		modelId: uuid('model_id')
			.notNull()
			.references(() => reasoningModels.id, { onDelete: 'restrict' }),
		modelVersionId: uuid('model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
		sourceLocatorId: uuid('source_locator_id').references(() => sourceLocators.id, {
			onDelete: 'set null'
		}),
		origin: classificationOriginEnum('origin').notNull().default('ai_generated'),
		aiProvider: aiProviderEnum('ai_provider'),
		aiModelId: text('ai_model_id'),
		aiUsageLogId: uuid('ai_usage_log_id').references(() => aiUsageLogs.id, {
			onDelete: 'set null'
		}),
		extractedConditionsJson: jsonb('extracted_conditions_json')
			.$type<ExtractedConditionItem[]>()
			.default([])
			.notNull(),
		appliedNodesJson: jsonb('applied_nodes_json')
			.$type<AppliedNodeReference[]>()
			.default([])
			.notNull(),
		decisionPathJson: jsonb('decision_path_json')
			.$type<DecisionPathStep[]>()
			.default([])
			.notNull(),
		workedCheckMarkdown: text('worked_check_markdown'),
		coverageStatus: classificationCoverageEnum('coverage_status').notNull(),
		coverageExplanation: text('coverage_explanation').notNull(),
		identifiedGapsJson: jsonb('identified_gaps_json').$type<string[]>().default([]).notNull(),
		isOutdated: boolean('is_outdated').notNull().default(false),
		outdatedReason: text('outdated_reason'),
		outdatedSinceVersionId: uuid('outdated_since_version_id').references(
			() => reasoningModelVersions.id,
			{ onDelete: 'set null' }
		),
		reviewState: reasoningNodeReviewStateEnum('review_state').notNull().default('draft'),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		reviewerComment: text('reviewer_comment'),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('q_class_reports_question_ver_idx').on(table.questionId, table.modelVersionId),
		index('q_class_reports_model_outdated_idx').on(table.modelId, table.isOutdated),
		index('q_class_reports_coverage_idx').on(table.modelId, table.coverageStatus)
	]
);

/**
 * Derived reverse index from any mathematical node revision to all associated classification reports/questions.
 */
export const classificationNodeLinks = pgTable(
	'classification_node_links',
	{
		reportId: uuid('report_id')
			.notNull()
			.references(() => questionClassificationReports.id, { onDelete: 'cascade' }),
		nodeRevisionId: uuid('node_revision_id')
			.notNull()
			.references(() => reasoningNodeRevisions.id, { onDelete: 'restrict' }),
		stableNodeId: text('stable_node_id').notNull(),
		sourceLocatorId: uuid('source_locator_id').references(() => sourceLocators.id, {
			onDelete: 'set null'
		}),
		justification: text('justification').notNull().default('')
	},
	(table) => [
		primaryKey({ columns: [table.reportId, table.nodeRevisionId] }),
		index('classification_node_links_stable_idx').on(table.stableNodeId),
		index('classification_node_links_node_rev_idx').on(table.nodeRevisionId)
	]
);

/**
 * Governed model change proposals. AI output can create proposals, never directly mutate approved models.
 */
export const reasoningModelProposals = pgTable(
	'reasoning_model_proposals',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		modelId: uuid('model_id')
			.notNull()
			.references(() => reasoningModels.id, { onDelete: 'cascade' }),
		baseModelVersionId: uuid('base_model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
		sourceReportId: uuid('source_report_id').references(() => questionClassificationReports.id, {
			onDelete: 'set null'
		}),
		scope: reasoningModelScopeEnum('scope').notNull().default('global'),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		changeType: proposalChangeTypeEnum('change_type').notNull(),
		proposedChangesJson: jsonb('proposed_changes_json')
			.$type<Record<string, unknown>>()
			.notNull(),
		mathematicalRationale: text('mathematical_rationale').notNull(),
		supportingSourceLocatorId: uuid('supporting_source_locator_id').references(
			() => sourceLocators.id,
			{ onDelete: 'set null' }
		),
		impactSummaryJson: jsonb('impact_summary_json')
			.$type<Record<string, unknown>>()
			.default({})
			.notNull(),
		status: proposalStatusEnum('status').notNull().default('pending'),
		proposedBy: uuid('proposed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		reviewerComment: text('reviewer_comment'),
		publishedVersionId: uuid('published_version_id').references(
			() => reasoningModelVersions.id,
			{ onDelete: 'set null' }
		),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('reasoning_proposals_model_status_idx').on(table.modelId, table.status),
		index('reasoning_proposals_scope_status_idx').on(table.scope, table.status)
	]
);

/**
 * Explicit recheck queue identifying affected questions when a model version changes.
 */
export const classificationRecheckQueue = pgTable(
	'classification_recheck_queue',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		reportId: uuid('report_id')
			.notNull()
			.references(() => questionClassificationReports.id, { onDelete: 'cascade' }),
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
		previousModelVersionId: uuid('previous_model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
		newModelVersionId: uuid('new_model_version_id')
			.notNull()
			.references(() => reasoningModelVersions.id, { onDelete: 'restrict' }),
		proposalId: uuid('proposal_id').references(() => reasoningModelProposals.id, {
			onDelete: 'set null'
		}),
		recheckReason: recheckReasonEnum('recheck_reason').notNull(),
		status: recheckStatusEnum('status').notNull().default('pending'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' })
	},
	(table) => [
		index('recheck_queue_new_ver_status_idx').on(table.newModelVersionId, table.status),
		index('recheck_queue_question_idx').on(table.questionId)
	]
);
