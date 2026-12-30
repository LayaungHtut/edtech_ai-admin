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
	primaryKey
} from 'drizzle-orm/pg-core';
import { users } from './identity';
import { concepts, curricula, difficultyLevelEnum, lifecycleStatusEnum } from './academic';
import { classrooms } from './classroom';
import { contentSourceScopeEnum, misconceptionTags } from './content';

export const assessmentTypeEnum = pgEnum('assessment_type', [
	'diagnostic',
	'formative',
	'summative',
	'practice_check',
	'retention_check'
]);

export const questionTypeEnum = pgEnum('question_type', [
	'mcq_single',
	'mcq_multi',
	'numeric',
	'short_answer',
	'step_proof',
	'true_false'
]);

export const assignmentStatusEnum = pgEnum('assignment_status', ['scheduled', 'open', 'closed']);

export const attemptStatusEnum = pgEnum('attempt_status', [
	'in_progress',
	'submitted',
	'graded',
	'abandoned'
]);

export const assessments = pgTable(
	'assessments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		title: text('title').notNull(),
		description: text('description'),
		assessmentType: assessmentTypeEnum('assessment_type').notNull().default('formative'),
		sourceScope: contentSourceScopeEnum('source_scope').notNull().default('canonical'),
		curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		timeLimitMinutes: integer('time_limit_minutes'),
		passThresholdPct: numeric('pass_threshold_pct', { precision: 5, scale: 2 })
			.default('70.00')
			.notNull(),
		maxAttempts: integer('max_attempts').default(1),
		shuffleQuestions: boolean('shuffle_questions').notNull().default(false),
		authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('assessments_curriculum_idx').on(table.curriculumId, table.status),
		index('assessments_classroom_idx').on(table.classroomId)
	]
);

export const assessmentQuestions = pgTable(
	'assessment_questions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		assessmentId: uuid('assessment_id').references(() => assessments.id, { onDelete: 'cascade' }),
		sourceScope: contentSourceScopeEnum('source_scope').notNull().default('canonical'),
		questionType: questionTypeEnum('question_type').notNull().default('mcq_single'),
		promptMarkdown: text('prompt_markdown').notNull(),
		solutionMarkdown: text('solution_markdown'),
		hintsJson: jsonb('hints_json').$type<string[]>().default([]).notNull(),
		difficulty: difficultyLevelEnum('difficulty').notNull().default('intermediate'),
		points: numeric('points', { precision: 6, scale: 2 }).default('1.00').notNull(),
		sortOrder: integer('sort_order').notNull().default(0),
		status: lifecycleStatusEnum('status').notNull().default('draft'),
		authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('assessment_questions_assessment_idx').on(table.assessmentId, table.sortOrder)]
);

export const answerOptions = pgTable(
	'answer_options',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
		label: text('label').notNull(),
		optionMarkdown: text('option_markdown').notNull(),
		isCorrect: boolean('is_correct').notNull().default(false),
		misconceptionTagId: uuid('misconception_tag_id').references(() => misconceptionTags.id, {
			onDelete: 'set null'
		}),
		feedbackMarkdown: text('feedback_markdown'),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(table) => [index('answer_options_question_idx').on(table.questionId, table.sortOrder)]
);

export const questionConceptMappings = pgTable(
	'question_concept_mappings',
	{
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		weight: numeric('weight', { precision: 4, scale: 2 }).default('1.00').notNull(),
		isPrimary: boolean('is_primary').notNull().default(true)
	},
	(table) => [
		primaryKey({ columns: [table.questionId, table.conceptId] }),
		index('question_concept_mappings_concept_idx').on(table.conceptId)
	]
);

export const questionMisconceptionMappings = pgTable(
	'question_misconception_mappings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'cascade' }),
		misconceptionTagId: uuid('misconception_tag_id')
			.notNull()
			.references(() => misconceptionTags.id, { onDelete: 'cascade' }),
		answerOptionId: uuid('answer_option_id').references(() => answerOptions.id, {
			onDelete: 'set null'
		}),
		detectionRuleJson: jsonb('detection_rule_json')
			.$type<Record<string, unknown>>()
			.default({})
			.notNull()
	},
	(table) => [index('question_misconception_q_idx').on(table.questionId)]
);

export const assessmentAssignments = pgTable(
	'assessment_assignments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		assessmentId: uuid('assessment_id')
			.notNull()
			.references(() => assessments.id, { onDelete: 'cascade' }),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'cascade' }),
		studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }),
		assignedBy: uuid('assigned_by').references(() => users.id, { onDelete: 'set null' }),
		availableFrom: timestamp('available_from', { withTimezone: true }),
		dueAt: timestamp('due_at', { withTimezone: true }),
		status: assignmentStatusEnum('status').notNull().default('open'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('assessment_assignments_classroom_idx').on(table.classroomId, table.status),
		index('assessment_assignments_student_idx').on(table.studentId)
	]
);

export const assessmentAttempts = pgTable(
	'assessment_attempts',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		assessmentId: uuid('assessment_id')
			.notNull()
			.references(() => assessments.id, { onDelete: 'restrict' }),
		assignmentId: uuid('assignment_id').references(() => assessmentAssignments.id, {
			onDelete: 'set null'
		}),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		attemptNumber: integer('attempt_number').notNull().default(1),
		status: attemptStatusEnum('status').notNull().default('in_progress'),
		scoreRaw: numeric('score_raw', { precision: 8, scale: 2 }),
		scoreMax: numeric('score_max', { precision: 8, scale: 2 }),
		scorePct: numeric('score_pct', { precision: 5, scale: 2 }),
		startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
		submittedAt: timestamp('submitted_at', { withTimezone: true }),
		gradedAt: timestamp('graded_at', { withTimezone: true })
	},
	(table) => [
		index('assessment_attempts_student_idx').on(table.studentId, table.assessmentId),
		index('assessment_attempts_status_idx').on(table.status, table.submittedAt)
	]
);

export const studentResponses = pgTable(
	'student_responses',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		attemptId: uuid('attempt_id')
			.notNull()
			.references(() => assessmentAttempts.id, { onDelete: 'cascade' }),
		questionId: uuid('question_id')
			.notNull()
			.references(() => assessmentQuestions.id, { onDelete: 'restrict' }),
		selectedOptionIdsJson: jsonb('selected_option_ids_json').$type<string[]>().default([]).notNull(),
		responseText: text('response_text'),
		isCorrect: boolean('is_correct'),
		pointsAwarded: numeric('points_awarded', { precision: 6, scale: 2 }),
		timeSpentSeconds: integer('time_spent_seconds').default(0).notNull(),
		detectedMisconceptionId: uuid('detected_misconception_id').references(
			() => misconceptionTags.id,
			{ onDelete: 'set null' }
		),
		feedbackMarkdown: text('feedback_markdown'),
		answeredAt: timestamp('answered_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('student_responses_attempt_idx').on(table.attemptId),
		index('student_responses_question_idx').on(table.questionId)
	]
);
