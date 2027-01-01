import {
	pgTable,
	pgEnum,
	uuid,
	text,
	integer,
	boolean,
	numeric,
	timestamp,
	jsonb,
	index,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { institutions, users } from './identity';
import { curricula } from './academic';
import { classrooms } from './classroom';
import { mediaAssets } from './content';

export const settingCategoryEnum = pgEnum('setting_category', [
	'registration',
	'academic',
	'assessment',
	'hints',
	'practice',
	'retention',
	'ai',
	'files',
	'notifications',
	'security'
]);

export const aiProviderEnum = pgEnum('ai_provider', ['openrouter', 'groq']);

export const aiTaskPurposeEnum = pgEnum('ai_task_purpose', [
	'curriculum_extraction',
	'explanation_generation',
	'question_generation',
	'misconception_assistance',
	'feedback_generation',
	'practice_recommendation',
	'general'
]);

export const aiHealthStatusEnum = pgEnum('ai_health_status', [
	'healthy',
	'degraded',
	'unhealthy',
	'unknown'
]);

export const aiUsageStatusEnum = pgEnum('ai_usage_status', [
	'success',
	'fallback_success',
	'error',
	'timeout',
	'rate_limited'
]);

export const importFileExtensionEnum = pgEnum('import_file_extension', ['pdf', 'docx', 'txt']);

export const documentImportStatusEnum = pgEnum('document_import_status', [
	'uploaded',
	'extracting',
	'analyzing',
	'awaiting_review',
	'partially_approved',
	'approved',
	'rejected',
	'failed'
]);

export const processingJobTypeEnum = pgEnum('processing_job_type', [
	'text_extraction',
	'curriculum_analysis',
	'content_proposal'
]);

export const processingJobStatusEnum = pgEnum('processing_job_status', [
	'queued',
	'running',
	'completed',
	'failed',
	'cancelled'
]);

export const importReviewItemTypeEnum = pgEnum('import_review_item_type', [
	'chapter',
	'topic',
	'concept',
	'learning_objective',
	'relationship',
	'teaching_material',
	'question'
]);

export const importReviewStatusEnum = pgEnum('import_review_status', [
	'pending',
	'approved',
	'rejected',
	'published'
]);

export const sourceExtractionStateEnum = pgEnum('source_extraction_state', [
	'uploaded',
	'extracting',
	'extracted',
	'failed'
]);

export const sourceReviewStateEnum = pgEnum('source_review_state', [
	'unreviewed',
	'in_review',
	'verified',
	'rejected'
]);

export const sourceLocatorItemTypeEnum = pgEnum('source_locator_item_type', [
	'definition',
	'theorem',
	'example',
	'exercise',
	'worked_solution',
	'teacher_extension'
]);

export const sourceProvenanceOriginEnum = pgEnum('source_provenance_origin', [
	'extracted',
	'human_verified',
	'teacher_authored'
]);

export const platformSettings = pgTable(
	'platform_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		category: settingCategoryEnum('category').notNull(),
		key: text('key').notNull(),
		valueJson: jsonb('value_json').$type<unknown>().notNull(),
		allowClassroomOverride: boolean('allow_classroom_override').notNull().default(false),
		allowStudentOverride: boolean('allow_student_override').notNull().default(false),
		description: text('description'),
		updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('platform_settings_key_uq').on(table.key),
		index('platform_settings_category_idx').on(table.category)
	]
);

export const aiProviderConfigs = pgTable(
	'ai_provider_configs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: text('name').notNull(),
		provider: aiProviderEnum('provider').notNull(),
		modelId: text('model_id').notNull(),
		taskPurpose: aiTaskPurposeEnum('task_purpose').notNull().default('general'),
		isDefault: boolean('is_default').notNull().default(false),
		fallbackPriority: integer('fallback_priority').notNull().default(100),
		isEnabled: boolean('is_enabled').notNull().default(true),
		temperature: numeric('temperature', { precision: 3, scale: 2 }).default('0.30').notNull(),
		maxTokens: integer('max_tokens').notNull().default(2048),
		timeoutMs: integer('timeout_ms').notNull().default(30000),
		dailyTokenLimit: integer('daily_token_limit').notNull().default(500000),
		monthlyBudgetUsd: numeric('monthly_budget_usd', { precision: 10, scale: 2 })
			.default('100.00')
			.notNull(),
		lastHealthStatus: aiHealthStatusEnum('last_health_status').notNull().default('unknown'),
		lastHealthCheckAt: timestamp('last_health_check_at', { withTimezone: true }),
		lastHealthLatencyMs: integer('last_health_latency_ms'),
		updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('ai_provider_configs_task_priority_idx').on(
			table.taskPurpose,
			table.isEnabled,
			table.fallbackPriority
		)
	]
);

export const aiUsageLogs = pgTable(
	'ai_usage_logs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		providerConfigId: uuid('provider_config_id').references(() => aiProviderConfigs.id, {
			onDelete: 'set null'
		}),
		provider: aiProviderEnum('provider').notNull(),
		modelId: text('model_id').notNull(),
		taskPurpose: aiTaskPurposeEnum('task_purpose').notNull(),
		actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		promptTokens: integer('prompt_tokens').notNull().default(0),
		completionTokens: integer('completion_tokens').notNull().default(0),
		totalTokens: integer('total_tokens').notNull().default(0),
		estimatedCostUsd: numeric('estimated_cost_usd', { precision: 10, scale: 6 })
			.default('0.000000')
			.notNull(),
		latencyMs: integer('latency_ms').notNull().default(0),
		status: aiUsageStatusEnum('status').notNull(),
		errorCode: text('error_code'),
		correlationId: text('correlation_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('ai_usage_logs_created_provider_idx').on(table.createdAt, table.provider, table.taskPurpose),
		index('ai_usage_logs_correlation_idx').on(table.correlationId)
	]
);

export const notifications = pgTable(
	'notifications',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		title: text('title').notNull(),
		body: text('body').notNull(),
		actionUrl: text('action_url'),
		isRead: boolean('is_read').notNull().default(false),
		readAt: timestamp('read_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('notifications_user_read_idx').on(table.userId, table.isRead, table.createdAt)]
);

export const auditLogs = pgTable(
	'audit_logs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
		actorRole: text('actor_role'),
		action: text('action').notNull(),
		resourceType: text('resource_type').notNull(),
		resourceId: text('resource_id'),
		beforeJson: jsonb('before_json').$type<Record<string, unknown> | null>(),
		afterJson: jsonb('after_json').$type<Record<string, unknown> | null>(),
		metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		correlationId: text('correlation_id').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('audit_logs_created_at_idx').on(table.createdAt),
		index('audit_logs_resource_idx').on(table.resourceType, table.resourceId),
		index('audit_logs_actor_idx').on(table.actorUserId),
		index('audit_logs_correlation_idx').on(table.correlationId)
	]
);

export const documentImports = pgTable(
	'document_imports',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		uploadedBy: uuid('uploaded_by')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		targetCurriculumId: uuid('target_curriculum_id').references(() => curricula.id, {
			onDelete: 'set null'
		}),
		fileName: text('file_name').notNull(),
		mimeType: text('mime_type').notNull(),
		fileExtension: importFileExtensionEnum('file_extension').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		sha256Checksum: text('sha256_checksum').notNull(),
		storageUrl: text('storage_url'),
		cloudinaryPublicId: text('cloudinary_public_id'),
		extractedText: text('extracted_text'),
		status: documentImportStatusEnum('status').notNull().default('uploaded'),
		errorMessage: text('error_message'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('document_imports_status_idx').on(table.status, table.createdAt),
		index('document_imports_uploader_idx').on(table.uploadedBy)
	]
);

export const documentProcessingJobs = pgTable(
	'document_processing_jobs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		importId: uuid('import_id')
			.notNull()
			.references(() => documentImports.id, { onDelete: 'cascade' }),
		jobType: processingJobTypeEnum('job_type').notNull(),
		status: processingJobStatusEnum('status').notNull().default('queued'),
		attempts: integer('attempts').notNull().default(0),
		maxAttempts: integer('max_attempts').notNull().default(3),
		progressPct: integer('progress_pct').notNull().default(0),
		resultPayloadJson: jsonb('result_payload_json')
			.$type<Record<string, unknown>>()
			.default({})
			.notNull(),
		errorMessage: text('error_message'),
		startedAt: timestamp('started_at', { withTimezone: true }),
		completedAt: timestamp('completed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('document_processing_jobs_import_idx').on(table.importId, table.jobType),
		index('document_processing_jobs_status_idx').on(table.status, table.createdAt)
	]
);

export const importReviewItems = pgTable(
	'import_review_items',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		importId: uuid('import_id')
			.notNull()
			.references(() => documentImports.id, { onDelete: 'cascade' }),
		itemType: importReviewItemTypeEnum('item_type').notNull(),
		proposedPayloadJson: jsonb('proposed_payload_json')
			.$type<Record<string, unknown>>()
			.notNull(),
		editedPayloadJson: jsonb('edited_payload_json').$type<Record<string, unknown> | null>(),
		sourceReference: text('source_reference').notNull(),
		confidenceScore: numeric('confidence_score', { precision: 4, scale: 3 })
			.default('0.800')
			.notNull(),
		reviewStatus: importReviewStatusEnum('review_status').notNull().default('pending'),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		publishedEntityId: uuid('published_entity_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('import_review_items_import_status_idx').on(table.importId, table.reviewStatus)
	]
);

/**
 * Canonical source document registry for textbook uploads and provenance.
 * Reuses document_imports / media_assets where present; unknown publisher/edition metadata remains NULL.
 */
export const sourceDocuments = pgTable(
	'source_documents',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sourceCode: text('source_code').notNull(),
		revision: integer('revision').notNull().default(1),
		documentImportId: uuid('document_import_id').references(() => documentImports.id, {
			onDelete: 'set null'
		}),
		mediaAssetId: uuid('media_asset_id').references(() => mediaAssets.id, {
			onDelete: 'set null'
		}),
		storageReference: text('storage_reference').notNull(),
		sha256Checksum: text('sha256_checksum').notNull(),
		originalFilename: text('original_filename').notNull(),
		title: text('title').notNull(),
		edition: text('edition'),
		publisher: text('publisher'),
		isbn: text('isbn'),
		metadataVerified: boolean('metadata_verified').notNull().default(false),
		pageCount: integer('page_count'),
		extractionState: sourceExtractionStateEnum('extraction_state').notNull().default('uploaded'),
		reviewState: sourceReviewStateEnum('review_state').notNull().default('unreviewed'),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
		uploadedBy: uuid('uploaded_by')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('source_documents_code_rev_uq').on(table.sourceCode, table.revision),
		index('source_documents_checksum_idx').on(table.sha256Checksum),
		index('source_documents_review_idx').on(table.reviewState, table.extractionState)
	]
);

/**
 * Exact page/section/exercise/question/subquestion provenance locators.
 * PDF page indices are 1-based; printed page labels are stored separately because they may differ.
 */
export const sourceLocators = pgTable(
	'source_locators',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sourceDocumentId: uuid('source_document_id')
			.notNull()
			.references(() => sourceDocuments.id, { onDelete: 'cascade' }),
		sourceRevision: integer('source_revision').notNull().default(1),
		pdfPageIndex: integer('pdf_page_index').notNull(),
		printedPageLabel: text('printed_page_label'),
		chapterLabel: text('chapter_label'),
		sectionLabel: text('section_label'),
		itemType: sourceLocatorItemTypeEnum('item_type').notNull().default('exercise'),
		exerciseLabel: text('exercise_label'),
		questionLabel: text('question_label'),
		subquestionLabel: text('subquestion_label'),
		extractedExcerpt: text('extracted_excerpt'),
		correctedExcerpt: text('corrected_excerpt'),
		provenanceOrigin: sourceProvenanceOriginEnum('provenance_origin')
			.notNull()
			.default('extracted'),
		verifiedBy: uuid('verified_by').references(() => users.id, { onDelete: 'set null' }),
		verifiedAt: timestamp('verified_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('source_locators_doc_page_idx').on(table.sourceDocumentId, table.pdfPageIndex),
		index('source_locators_item_type_idx').on(table.itemType)
	]
);
