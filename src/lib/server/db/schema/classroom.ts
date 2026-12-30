import {
	pgTable,
	pgEnum,
	uuid,
	text,
	timestamp,
	jsonb,
	uniqueIndex,
	index
} from 'drizzle-orm/pg-core';
import { institutions, users } from './identity';
import { curricula, subjects, academicLevels } from './academic';

export const classroomStatusEnum = pgEnum('classroom_status', ['active', 'archived']);

export const classroomRoleEnum = pgEnum('classroom_role', [
	'lead_teacher',
	'co_teacher',
	'student'
]);

export const classroomMembershipStatusEnum = pgEnum('classroom_membership_status', [
	'active',
	'invited',
	'dropped'
]);

export const classrooms = pgTable(
	'classrooms',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		institutionId: uuid('institution_id')
			.notNull()
			.references(() => institutions.id, { onDelete: 'cascade' }),
		curriculumId: uuid('curriculum_id').references(() => curricula.id, { onDelete: 'set null' }),
		subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
		academicLevelId: uuid('academic_level_id').references(() => academicLevels.id, {
			onDelete: 'set null'
		}),
		name: text('name').notNull(),
		code: text('code').notNull(),
		term: text('term'),
		status: classroomStatusEnum('status').notNull().default('active'),
		createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('classrooms_code_unique_idx').on(table.code),
		index('classrooms_institution_status_idx').on(table.institutionId, table.status)
	]
);

export const classroomMemberships = pgTable(
	'classroom_memberships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		role: classroomRoleEnum('role').notNull().default('student'),
		status: classroomMembershipStatusEnum('status').notNull().default('active'),
		enrolledAt: timestamp('enrolled_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('classroom_memberships_unique_idx').on(table.classroomId, table.userId),
		index('classroom_memberships_user_idx').on(table.userId)
	]
);

export const classroomSettings = pgTable(
	'classroom_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		classroomId: uuid('classroom_id')
			.notNull()
			.references(() => classrooms.id, { onDelete: 'cascade' }),
		settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
		updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('classroom_settings_classroom_unique_idx').on(table.classroomId)]
);

export const studentSettings = pgTable(
	'student_settings',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('student_settings_student_unique_idx').on(table.studentId)]
);
