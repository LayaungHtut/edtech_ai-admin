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
import { concepts } from './academic';
import { classrooms } from './classroom';
import { misconceptionTags } from './content';
import { assessmentQuestions } from './assessment';

export const masteryStateEnum = pgEnum('mastery_state', [
	'not_started',
	'struggling',
	'developing',
	'proficient',
	'mastered',
	'decaying'
]);

export const mistakeSourceTypeEnum = pgEnum('mistake_source_type', [
	'assessment',
	'practice',
	'retention'
]);

export const practiceModeEnum = pgEnum('practice_mode', [
	'adaptive',
	'remediation',
	'drill',
	'mixed_review'
]);

export const practiceSessionStatusEnum = pgEnum('practice_session_status', [
	'active',
	'completed',
	'abandoned'
]);

export const hintSourceEnum = pgEnum('hint_source', ['authored', 'ai_generated']);

export const learningEventTypeEnum = pgEnum('learning_event_type', [
	'content_view',
	'practice_start',
	'practice_complete',
	'assessment_submit',
	'hint_request',
	'retention_review',
	'login'
]);

export const retentionStatusEnum = pgEnum('retention_status', [
	'scheduled',
	'due',
	'overdue',
	'paused'
]);

export const interventionTriggerEnum = pgEnum('intervention_trigger', [
	'manual',
	'mastery_drop',
	'repeated_misconception',
	'retention_failure'
]);

export const interventionStatusEnum = pgEnum('intervention_status', [
	'open',
	'in_progress',
	'resolved',
	'dismissed'
]);

export const masteryRecords = pgTable(
	'mastery_records',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		masteryScore: numeric('mastery_score', { precision: 5, scale: 2 }).default('0.00').notNull(),
		confidenceScore: numeric('confidence_score', { precision: 4, scale: 3 })
			.default('0.000')
			.notNull(),
		masteryState: masteryStateEnum('mastery_state').notNull().default('not_started'),
		attemptsCount: integer('attempts_count').notNull().default(0),
		correctCount: integer('correct_count').notNull().default(0),
		streakCount: integer('streak_count').notNull().default(0),
		lastEvaluatedAt: timestamp('last_evaluated_at', { withTimezone: true }),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('mastery_records_student_concept_uq').on(table.studentId, table.conceptId),
		index('mastery_records_concept_state_idx').on(table.conceptId, table.masteryState)
	]
);

export const mistakeRecords = pgTable(
	'mistake_records',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		misconceptionTagId: uuid('misconception_tag_id').references(() => misconceptionTags.id, {
			onDelete: 'set null'
		}),
		sourceType: mistakeSourceTypeEnum('source_type').notNull(),
		sourceResponseId: uuid('source_response_id'),
		errorSummary: text('error_summary').notNull(),
		aiAssistedDiagnosis: boolean('ai_assisted_diagnosis').notNull().default(false),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('mistake_records_student_concept_idx').on(table.studentId, table.conceptId),
		index('mistake_records_misconception_idx').on(table.misconceptionTagId, table.createdAt)
	]
);

export const practiceSessions = pgTable(
	'practice_sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
		targetConceptId: uuid('target_concept_id').references(() => concepts.id, {
			onDelete: 'set null'
		}),
		mode: practiceModeEnum('mode').notNull().default('adaptive'),
		status: practiceSessionStatusEnum('status').notNull().default('active'),
		questionsTotal: integer('questions_total').notNull().default(0),
		questionsCorrect: integer('questions_correct').notNull().default(0),
		startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
		completedAt: timestamp('completed_at', { withTimezone: true })
	},
	(table) => [
		index('practice_sessions_student_status_idx').on(table.studentId, table.status),
		index('practice_sessions_started_at_idx').on(table.startedAt)
	]
);

export const practiceResponses = pgTable(
	'practice_responses',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		sessionId: uuid('session_id')
			.notNull()
			.references(() => practiceSessions.id, { onDelete: 'cascade' }),
		questionId: uuid('question_id').references(() => assessmentQuestions.id, {
			onDelete: 'set null'
		}),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		isCorrect: boolean('is_correct').notNull(),
		hintsUsed: integer('hints_used').notNull().default(0),
		timeSpentSeconds: integer('time_spent_seconds').notNull().default(0),
		responsePayloadJson: jsonb('response_payload_json')
			.$type<Record<string, unknown>>()
			.default({})
			.notNull(),
		feedbackMarkdown: text('feedback_markdown'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('practice_responses_session_idx').on(table.sessionId),
		index('practice_responses_concept_idx').on(table.conceptId, table.createdAt)
	]
);

export const hintEvents = pgTable(
	'hint_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		questionId: uuid('question_id').references(() => assessmentQuestions.id, {
			onDelete: 'set null'
		}),
		practiceSessionId: uuid('practice_session_id').references(() => practiceSessions.id, {
			onDelete: 'set null'
		}),
		hintLevel: integer('hint_level').notNull().default(1),
		hintSource: hintSourceEnum('hint_source').notNull().default('authored'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('hint_events_student_concept_idx').on(table.studentId, table.conceptId)]
);

export const learningActivityEvents = pgTable(
	'learning_activity_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'set null'
		}),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
		conceptId: uuid('concept_id').references(() => concepts.id, { onDelete: 'set null' }),
		eventType: learningEventTypeEnum('event_type').notNull(),
		durationSeconds: integer('duration_seconds').notNull().default(0),
		metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
		occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('learning_activity_occurred_type_idx').on(table.occurredAt, table.eventType),
		index('learning_activity_inst_occurred_idx').on(table.institutionId, table.occurredAt),
		index('learning_activity_user_idx').on(table.userId, table.occurredAt)
	]
);

export const retentionSchedules = pgTable(
	'retention_schedules',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		intervalDays: numeric('interval_days', { precision: 6, scale: 2 }).default('1.00').notNull(),
		easeFactor: numeric('ease_factor', { precision: 4, scale: 2 }).default('2.50').notNull(),
		repetitionCount: integer('repetition_count').notNull().default(0),
		nextReviewAt: timestamp('next_review_at', { withTimezone: true }).notNull(),
		lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
		status: retentionStatusEnum('status').notNull().default('scheduled'),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('retention_schedules_student_concept_uq').on(table.studentId, table.conceptId),
		index('retention_schedules_status_next_idx').on(table.status, table.nextReviewAt)
	]
);

export const retentionAttempts = pgTable(
	'retention_attempts',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		scheduleId: uuid('schedule_id')
			.notNull()
			.references(() => retentionSchedules.id, { onDelete: 'cascade' }),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		conceptId: uuid('concept_id')
			.notNull()
			.references(() => concepts.id, { onDelete: 'cascade' }),
		recallScore: numeric('recall_score', { precision: 5, scale: 2 }).notNull(),
		passed: boolean('passed').notNull(),
		intervalBeforeDays: numeric('interval_before_days', { precision: 6, scale: 2 }).notNull(),
		intervalAfterDays: numeric('interval_after_days', { precision: 6, scale: 2 }).notNull(),
		attemptedAt: timestamp('attempted_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('retention_attempts_schedule_idx').on(table.scheduleId, table.attemptedAt)]
);

export const interventionRecords = pgTable(
	'intervention_records',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		classroomId: uuid('classroom_id').references(() => classrooms.id, { onDelete: 'set null' }),
		conceptId: uuid('concept_id').references(() => concepts.id, { onDelete: 'set null' }),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		triggerType: interventionTriggerEnum('trigger_type').notNull().default('manual'),
		status: interventionStatusEnum('status').notNull().default('open'),
		notes: text('notes').notNull(),
		actionPlanJson: jsonb('action_plan_json')
			.$type<Record<string, unknown>>()
			.default({})
			.notNull(),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('intervention_records_student_status_idx').on(table.studentId, table.status),
		index('intervention_records_classroom_idx').on(table.classroomId)
	]
);
