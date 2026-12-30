import {
	pgTable,
	pgEnum,
	uuid,
	text,
	integer,
	numeric,
	timestamp,
	jsonb,
	uniqueIndex,
	index
} from 'drizzle-orm/pg-core';
import { institutions, users } from './identity';
import { concepts, lifecycleStatusEnum } from './academic';
import { classrooms } from './classroom';

export const teachingModeEnum = pgEnum('teaching_mode', [
	'visuals',
	'real_life_examples',
	'step_by_step',
	'derivation',
	'example_problems'
]);

export const contentFormatEnum = pgEnum('content_format', [
	'markdown',
	'rich_text',
	'math_latex',
	'worked_example',
	'diagram',
	'video',
	'interactive'
]);

export const contentSourceScopeEnum = pgEnum('content_source_scope', ['canonical', 'teacher']);

export const explanationTypeEnum = pgEnum('explanation_type', [
	'intuition',
	'formal',
	'remedial',
	'summary',
	'analogy'
]);

export const mediaResourceTypeEnum = pgEnum('media_resource_type', ['image', 'video', 'raw']);

export const mediaStatusEnum = pgEnum('media_status', ['active', 'archived', 'deleted']);

export const misconceptionCategoryEnum = pgEnum('misconception_category', [
	'conceptual',
	'procedural',
	'computational',
	'reading',
	'transfer'
]);

export const severityLevelEnum = pgEnum('severity_level', ['low', 'medium', 'high']);

export const versionedEntityTypeEnum = pgEnum('versioned_entity_type', [
	'curriculum',
	'concept',
	'teaching_material',
	'concept_explanation'
]);

export const teachingMaterials = pgTable(
	'teaching_materials',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		teachingMode: teachingModeEnum('teaching_mode').notNull(),
		contentFormat: contentFormatEnum('content_format').notNull().default('markdown'),
		title: text('title').notNull(),
		bodyMarkdown: text('body_markdown').notNull().default(''),
		structuredPayloadJson: jsonb('structured_payload_json')
			.$type<Record<string, unknown>>()
			.notNull()
			.default({}),
		sourceScope: contentSourceScopeEnum('source_scope').notNull().default('canonical'),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
		reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('teaching_materials_lookup_idx').on(
			table.conceptId,
			table.teachingMode,
			table.sourceScope,
			table.status
		),
		index('teaching_materials_classroom_idx').on(table.classroomId)
	]
);

export const conceptExplanations = pgTable(
	'concept_explanations',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		explanationType: explanationTypeEnum('explanation_type').notNull().default('intuition'),
		readingLevel: text('reading_level').notNull().default('standard'),
		bodyMarkdown: text('body_markdown').notNull(),
		mathExpressionsJson: jsonb('math_expressions_json')
			.$type<string[]>()
			.notNull()
			.default([]),
		sourceScope: contentSourceScopeEnum('source_scope').notNull().default('canonical'),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('concept_explanations_concept_scope_idx').on(
			table.conceptId,
			table.sourceScope,
			table.status
		)
	]
);

export const mediaAssets = pgTable(
	'media_assets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		ownerId: uuid('owner_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		conceptId: uuid('concept_id').references(() => concepts.id, { onDelete: 'set null' }),
		teachingMaterialId: uuid('teaching_material_id').references(() => teachingMaterials.id, {
			onDelete: 'set null'
		}),
		cloudinaryPublicId: text('cloudinary_public_id').notNull(),
		secureUrl: text('secure_url').notNull(),
		resourceType: mediaResourceTypeEnum('resource_type').notNull().default('image'),
		mimeType: text('mime_type').notNull(),
		fileName: text('file_name').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		width: integer('width'),
		height: integer('height'),
		durationSeconds: numeric('duration_seconds', { precision: 10, scale: 2 }),
		altText: text('alt_text').notNull().default(''),
		sha256Checksum: text('sha256_checksum'),
		status: mediaStatusEnum('status').notNull().default('active'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('media_assets_cloudinary_id_unique_idx').on(table.cloudinaryPublicId),
		index('media_assets_concept_idx').on(table.conceptId),
		index('media_assets_material_idx').on(table.teachingMaterialId)
	]
);

export const misconceptionTags = pgTable(
	'misconception_tags',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		code: text('code').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		category: misconceptionCategoryEnum('category').notNull().default('conceptual'),
		severity: severityLevelEnum('severity').notNull().default('medium'),
		remediationGuidance: text('remediation_guidance').notNull().default(''),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('misconception_tags_code_unique_idx').on(table.code)]
);

export const conceptMisconceptions = pgTable(
	'concept_misconceptions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		misconceptionTagId: uuid('misconception_tag_id')
			.notNull()
			.references(() => misconceptionTags.id, { onDelete: 'cascade' }),
		exampleError: text('example_error').notNull().default(''),
		diagnosticCue: text('diagnostic_cue').notNull().default(''),
		remediationMaterialId: uuid('remediation_material_id').references(() => teachingMaterials.id, {
			onDelete: 'set null'
		})
	},
	(table) => [
		uniqueIndex('concept_misconceptions_unique_idx').on(table.conceptId, table.misconceptionTagId)
	]
);

export const contentVersions = pgTable(
	'content_versions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		entityType: versionedEntityTypeEnum('entity_type').notNull(),
		entityId: uuid('entity_id').notNull(),
		versionNumber: integer('version_number').notNull(),
		snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull(),
		changeSummary: text('change_summary').notNull().default(''),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('content_versions_entity_version_unique_idx').on(
			table.entityType,
			table.entityId,
			table.versionNumber
		),
		index('content_versions_entity_idx').on(table.entityType, table.entityId)
	]
);
