import {
	pgTable,
	pgEnum,
	uuid,
	text,
	boolean,
	integer,
	numeric,
	timestamp,
	uniqueIndex,
	index,
	check
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { institutions, users } from './identity';

export const lifecycleStatusEnum = pgEnum('lifecycle_status', [
	'draft',
	'in_review',
	'published',
	'unpublished',
	'archived'
]);

export const difficultyLevelEnum = pgEnum('difficulty_level', [
	'foundational',
	'intermediate',
	'advanced',
	'mastery'
]);

export const conceptRelationshipTypeEnum = pgEnum('concept_relationship_type', [
	'PARENT_CHILD',
	'PREREQUISITE',
	'RELATED_CONCEPT',
	'BUILDS_UPON',
	'COMMON_CONFUSION'
]);

export const bloomLevelEnum = pgEnum('bloom_level', [
	'remember',
	'understand',
	'apply',
	'analyze',
	'evaluate',
	'create'
]);

export const curricula = pgTable(
	'curricula',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		code: text('code').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		publishedBy: uuid('published_by').references(() => users.id, { onDelete: 'set null' }),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('curricula_code_unique_idx').on(table.code),
		index('curricula_status_idx').on(table.status),
		index('curricula_institution_idx').on(table.institutionId)
	]
);

export const academicLevels = pgTable(
	'academic_levels',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		name: text('name').notNull(),
		sortOrder: integer('sort_order').notNull().default(0),
		ageMin: integer('age_min'),
		ageMax: integer('age_max'),
		isActive: boolean('is_active').notNull().default(true),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('academic_levels_curriculum_idx').on(table.curriculumId, table.sortOrder),
		uniqueIndex('academic_levels_curriculum_code_idx').on(table.curriculumId, table.code)
	]
);

export const subjects = pgTable(
	'subjects',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		curriculumId: uuid('curriculum_id')
			.notNull()
			.references(() => curricula.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		icon: text('icon'),
		colorHex: text('color_hex').default('#4F46E5'),
		sortOrder: integer('sort_order').notNull().default(0),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('subjects_curriculum_code_unique_idx').on(table.curriculumId, table.code),
		index('subjects_curriculum_sort_idx').on(table.curriculumId, table.sortOrder)
	]
);

export const chapters = pgTable(
	'chapters',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		subjectId: uuid('subject_id')
			.notNull()
			.references(() => subjects.id, { onDelete: 'cascade' }),
		academicLevelId: uuid('academic_level_id')
			.notNull()
			.references(() => academicLevels.id, { onDelete: 'restrict' }),
		code: text('code').notNull(),
		title: text('title').notNull(),
		description: text('description').notNull().default(''),
		sortOrder: integer('sort_order').notNull().default(0),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('chapters_subject_level_sort_idx').on(
			table.subjectId,
			table.academicLevelId,
			table.sortOrder
		)
	]
);

export const topics = pgTable(
	'topics',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		chapterId: uuid('chapter_id')
			.notNull()
			.references(() => chapters.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		title: text('title').notNull(),
		description: text('description').notNull().default(''),
		sortOrder: integer('sort_order').notNull().default(0),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('topics_chapter_sort_idx').on(table.chapterId, table.sortOrder)]
);

export const concepts = pgTable(
	'concepts',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		topicId: uuid('topic_id')
			.notNull()
			.references(() => topics.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		name: text('name').notNull(),
		slug: text('slug').notNull(),
		description: text('description').notNull().default(''),
		difficulty: difficultyLevelEnum('difficulty').notNull().default('foundational'),
		estimatedMinutes: integer('estimated_minutes').notNull().default(15),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		version: integer('version').notNull().default(1),
		sortOrder: integer('sort_order').notNull().default(0),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('concepts_topic_status_idx').on(table.topicId, table.status),
		uniqueIndex('concepts_topic_code_unique_idx').on(table.topicId, table.code),
		index('concepts_slug_idx').on(table.slug)
	]
);

export const conceptRelationships = pgTable(
	'concept_relationships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sourceConceptId: uuid('source_concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		targetConceptId: uuid('target_concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		relationshipType: conceptRelationshipTypeEnum('relationship_type').notNull(),
		strength: numeric('strength', { precision: 4, scale: 3 }).notNull().default('1.000'),
		notes: text('notes'),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('concept_relationships_unique_edge_idx').on(
			table.sourceConceptId,
			table.targetConceptId,
			table.relationshipType
		),
		index('concept_relationships_target_idx').on(table.targetConceptId),
		check(
			'concept_relationships_no_self_loop_chk',
			sql`${table.sourceConceptId} <> ${table.targetConceptId}`
		)
	]
);

export const learningObjectives = pgTable(
	'learning_objectives',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		statement: text('statement').notNull(),
		bloomLevel: bloomLevelEnum('bloom_level').notNull().default('understand'),
		sortOrder: integer('sort_order').notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('learning_objectives_concept_idx').on(table.conceptId, table.sortOrder)]
);
