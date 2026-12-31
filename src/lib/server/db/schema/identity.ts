import {
	pgTable,
	pgEnum,
	uuid,
	text,
	boolean,
	integer,
	timestamp,
	jsonb,
	primaryKey,
	uniqueIndex,
	index
} from 'drizzle-orm/pg-core';

export const userStatusEnum = pgEnum('user_status', [
	'active',
	'suspended',
	'pending_verification',
	'deactivated'
]);

export const appScopeEnum = pgEnum('app_scope', ['admin', 'teacher', 'student']);

export const institutionTypeEnum = pgEnum('institution_type', [
	'school',
	'district',
	'university',
	'academy',
	'other'
]);

export const institutionStatusEnum = pgEnum('institution_status', [
	'active',
	'inactive',
	'suspended'
]);

export const institutionMemberRoleEnum = pgEnum('institution_member_role', [
	'institution_admin',
	'teacher',
	'student',
	'staff'
]);

export const membershipStatusEnum = pgEnum('membership_status', [
	'active',
	'invited',
	'suspended',
	'left'
]);

export const users = pgTable(
	'users',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		email: text('email').notNull(),
		passwordHash: text('password_hash').notNull(),
		status: userStatusEnum('status').notNull().default('active'),
		emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
		lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
		suspendedAt: timestamp('suspended_at', { withTimezone: true }),
		suspendedReason: text('suspended_reason'),
		failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
		lockedUntil: timestamp('locked_until', { withTimezone: true }),
		passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
		mustChangePassword: boolean('must_change_password').notNull().default(false),
		approvedAt: timestamp('approved_at', { withTimezone: true }),
		approvedBy: uuid('approved_by'),
		rejectionReason: text('rejection_reason'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('users_email_unique_idx').on(table.email),
		index('users_status_idx').on(table.status),
		index('users_created_at_idx').on(table.createdAt)
	]
);

export const profiles = pgTable(
	'profiles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		firstName: text('first_name').notNull().default(''),
		lastName: text('last_name').notNull().default(''),
		displayName: text('display_name').notNull(),
		avatarUrl: text('avatar_url'),
		phone: text('phone'),
		locale: text('locale').notNull().default('en-US'),
		timezone: text('timezone').notNull().default('UTC'),
		bio: text('bio'),
		metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('profiles_user_id_unique_idx').on(table.userId)]
);

export const roles = pgTable(
	'roles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		slug: text('slug').notNull(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		scope: appScopeEnum('scope').notNull(),
		hierarchyRank: integer('hierarchy_rank').notNull().default(10),
		isSystem: boolean('is_system').notNull().default(true),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [uniqueIndex('roles_slug_unique_idx').on(table.slug)]
);

export const permissions = pgTable(
	'permissions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		code: text('code').notNull(),
		resource: text('resource').notNull(),
		action: text('action').notNull(),
		description: text('description').notNull().default('')
	},
	(table) => [
		uniqueIndex('permissions_code_unique_idx').on(table.code),
		index('permissions_resource_idx').on(table.resource)
	]
);

export const rolePermissions = pgTable(
	'role_permissions',
	{
		roleId: uuid('role_id')
			.notNull()
			.references(() => roles.id, { onDelete: 'cascade' }),
		permissionId: uuid('permission_id')
			.notNull()
			.references(() => permissions.id, { onDelete: 'cascade' })
	},
	(table) => [primaryKey({ columns: [table.roleId, table.permissionId] })]
);

export const institutions = pgTable(
	'institutions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: text('name').notNull(),
		slug: text('slug').notNull(),
		type: institutionTypeEnum('type').notNull().default('school'),
		status: institutionStatusEnum('status').notNull().default('active'),
		country: text('country'),
		timezone: text('timezone').notNull().default('UTC'),
		contactEmail: text('contact_email'),
		logoUrl: text('logo_url'),
		settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('institutions_slug_unique_idx').on(table.slug),
		index('institutions_status_idx').on(table.status)
	]
);

export const userRoles = pgTable(
	'user_roles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		roleId: uuid('role_id')
			.notNull()
			.references(() => roles.id, { onDelete: 'restrict' }),
		institutionId: uuid('institution_id').references(() => institutions.id, {
			onDelete: 'cascade'
		}),
		assignedBy: uuid('assigned_by').references(() => users.id, { onDelete: 'set null' }),
		assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: timestamp('expires_at', { withTimezone: true })
	},
	(table) => [
		uniqueIndex('user_roles_unique_assignment_idx').on(
			table.userId,
			table.roleId,
			table.institutionId
		),
		index('user_roles_user_id_idx').on(table.userId),
		index('user_roles_role_id_idx').on(table.roleId)
	]
);

export const institutionMemberships = pgTable(
	'institution_memberships',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		institutionId: uuid('institution_id')
			.notNull()
			.references(() => institutions.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		memberRole: institutionMemberRoleEnum('member_role').notNull().default('student'),
		status: membershipStatusEnum('status').notNull().default('active'),
		joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('institution_memberships_unique_idx').on(table.institutionId, table.userId),
		index('institution_memberships_user_idx').on(table.userId)
	]
);

export const sessions = pgTable(
	'sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		appScope: appScopeEnum('app_scope').notNull().default('admin'),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		revokedReason: text('revoked_reason'),
		lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('sessions_token_hash_unique_idx').on(table.tokenHash),
		index('sessions_user_expires_idx').on(table.userId, table.expiresAt)
	]
);

export const passwordResetTokens = pgTable(
	'password_reset_tokens',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('password_reset_tokens_hash_unique_idx').on(table.tokenHash),
		index('password_reset_tokens_user_idx').on(table.userId)
	]
);

export const authHandoffTokens = pgTable(
	'auth_handoff_tokens',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		sourceApp: appScopeEnum('source_app').notNull(),
		targetApp: appScopeEnum('target_app').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		consumedAt: timestamp('consumed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('auth_handoff_tokens_hash_unique_idx').on(table.tokenHash),
		index('auth_handoff_tokens_user_idx').on(table.userId)
	]
);
