import { pathToFileURL } from 'node:url';
import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';

config({ path: new URL('../../../../.env', import.meta.url) });
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';
import {
	DEFAULT_ROLE_PERMISSIONS,
	PERMISSIONS,
	ROLE_HIERARCHY_RANK,
	SYSTEM_ROLE_SLUGS
} from '../auth/rbac';
import { eq } from 'drizzle-orm';

/**
 * Idempotent system bootstrap: seeds canonical RBAC roles, permissions, role_permissions,
 * and default platform_settings. Safe to run in any environment.
 */
export async function bootstrapSystemMetadata() {
	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error('DATABASE_URL is required');

	const db = drizzle(neon(databaseUrl), { schema });

	const systemRoles = [
		{
			slug: SYSTEM_ROLE_SLUGS.SUPER_ADMIN,
			name: 'Super Admin',
			description: 'Full platform governance, security settings, and role administration',
			scope: 'admin' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.super_admin,
			isSystem: true
		},
		{
			slug: SYSTEM_ROLE_SLUGS.PLATFORM_ADMIN,
			name: 'Platform Admin',
			description: 'Users, institutions, curriculum, AI configs, settings, and analytics',
			scope: 'admin' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.platform_admin,
			isSystem: true
		},
		{
			slug: SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER,
			name: 'Curriculum Manager',
			description: 'Curricula, concepts, relationships, 5-mode content, and document import approval',
			scope: 'admin' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.curriculum_manager,
			isSystem: true
		},
		{
			slug: SYSTEM_ROLE_SLUGS.SUPPORT_ADMIN,
			name: 'Support Admin',
			description: 'User lookup, account support, suspension, and read-only audit/analytics',
			scope: 'admin' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.support_admin,
			isSystem: true
		},
		{
			slug: SYSTEM_ROLE_SLUGS.TEACHER,
			name: 'Teacher',
			description: 'Classroom instruction, teacher materials, and student progress monitoring',
			scope: 'teacher' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.teacher,
			isSystem: true
		},
		{
			slug: SYSTEM_ROLE_SLUGS.STUDENT,
			name: 'Student',
			description: 'Curriculum learning, assessments, adaptive practice, and retention reviews',
			scope: 'student' as const,
			hierarchyRank: ROLE_HIERARCHY_RANK.student,
			isSystem: true
		}
	];

	for (const r of systemRoles) {
		await db.insert(schema.roles).values(r).onConflictDoNothing({ target: schema.roles.slug });
	}

	const allPermissions = Object.values(PERMISSIONS).map((code) => {
		const [resource, action] = code.split('.');
		return {
			code,
			resource,
			action,
			description: `Allows ${action} operations on ${resource}`
		};
	});

	for (const p of allPermissions) {
		await db
			.insert(schema.permissions)
			.values(p)
			.onConflictDoNothing({ target: schema.permissions.code });
	}

	const dbRoles = await db.select().from(schema.roles);
	const dbPerms = await db.select().from(schema.permissions);
	const permByCode = new Map(dbPerms.map((p) => [p.code, p.id]));

	for (const role of dbRoles) {
		const permCodes = DEFAULT_ROLE_PERMISSIONS[role.slug] ?? [];
		for (const code of permCodes) {
			const permId = permByCode.get(code);
			if (!permId) continue;
			await db
				.insert(schema.rolePermissions)
				.values({ roleId: role.id, permissionId: permId })
				.onConflictDoNothing();
		}
	}

	const defaultSettings: Array<{
		category: (typeof schema.platformSettings.$inferInsert)['category'];
		key: string;
		valueJson: unknown;
		allowClassroomOverride: boolean;
		allowStudentOverride: boolean;
		description: string;
	}> = [
		{
			category: 'registration',
			key: 'registration.self_signup_enabled',
			valueJson: { enabled: false },
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Allow self-service account registration without institutional invite'
		},
		{
			category: 'assessment',
			key: 'assessment.default_pass_threshold_pct',
			valueJson: { value: 75 },
			allowClassroomOverride: true,
			allowStudentOverride: false,
			description: 'Default passing score percentage for assessments'
		},
		{
			category: 'assessment',
			key: 'assessment.foundation_pass_threshold_pct',
			valueJson: { value: 70, minAllowedPct: 50, maxAllowedPct: 100 },
			allowClassroomOverride: true,
			allowStudentOverride: false,
			description: 'Configurable default foundation pass threshold for unlocking chapter Maze assessments'
		},
		{
			category: 'assessment',
			key: 'assessment.maze_unlock_policy',
			valueJson: {
				defaultFoundationChangePolicy: 'preserve_existing_passes',
				defaultClassroomTransferPolicy: 'reverify_target_classroom',
				defaultFeedbackReleasePolicy: 'after_submission',
				defaultMaxFoundationAttempts: 3,
				defaultRetryCooldownMinutes: 0
			},
			allowClassroomOverride: true,
			allowStudentOverride: false,
			description: 'Canonical chapter Foundation-to-Maze unlock, retry, transfer, and feedback-release defaults'
		},
		{
			category: 'academic',
			key: 'reasoning.governance_policy',
			valueJson: {
				requireAdminApprovalForGlobalModel: true,
				allowTeacherClassroomProposals: true,
				requireSourceLocatorForApproval: true,
				autoFlagOutdatedReportsOnPublish: true
			},
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Non-overridable governance rules for mathematical reasoning models and proposals'
		},
		{
			category: 'hints',
			key: 'hints.penalty_per_level_pct',
			valueJson: { value: 10, maxHints: 3 },
			allowClassroomOverride: true,
			allowStudentOverride: false,
			description: 'Mastery credit penalty per hint level requested'
		},
		{
			category: 'practice',
			key: 'practice.default_mode',
			valueJson: { mode: 'adaptive', dailyGoalQuestions: 15 },
			allowClassroomOverride: true,
			allowStudentOverride: true,
			description: 'Default student practice mode and daily question target'
		},
		{
			category: 'retention',
			key: 'retention.spaced_intervals_days',
			valueJson: { intervals: [1, 3, 7, 14, 30, 60], masteryThreshold: 85 },
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Canonical spaced-repetition review intervals in days'
		},
		{
			category: 'ai',
			key: 'ai.daily_platform_token_cap',
			valueJson: { maxTokensPerDay: 2000000, allowAiHints: true },
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Non-overridable platform daily AI token ceiling'
		},
		{
			category: 'files',
			key: 'files.max_upload_mb',
			valueJson: { importMaxMb: 20, mediaMaxMb: 25 },
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Non-overridable maximum upload file sizes in MB'
		},
		{
			category: 'notifications',
			key: 'notifications.digest_enabled',
			valueJson: { emailDigest: true, inAppAlerts: true },
			allowClassroomOverride: true,
			allowStudentOverride: true,
			description: 'Default notification preferences'
		},
		{
			category: 'security',
			key: 'security.session_ttl_hours',
			valueJson: { hours: 8, maxFailedLogins: 5, lockoutMinutes: 15 },
			allowClassroomOverride: false,
			allowStudentOverride: false,
			description: 'Non-overridable session lifetime and brute-force lockout policy'
		}
	];

	for (const setting of defaultSettings) {
		await db
			.insert(schema.platformSettings)
			.values(setting)
			.onConflictDoNothing({ target: schema.platformSettings.key });
	}

	const existingProviders = await db.select().from(schema.aiProviderConfigs);
	if (existingProviders.length === 0) {
		await db.insert(schema.aiProviderConfigs).values([
			{
				name: 'OpenRouter Primary — Curriculum & Content',
				provider: 'openrouter',
				modelId: 'anthropic/claude-3.5-sonnet',
				taskPurpose: 'curriculum_extraction',
				isDefault: true,
				fallbackPriority: 10,
				isEnabled: true,
				temperature: '0.20',
				maxTokens: 4096,
				timeoutMs: 45000,
				dailyTokenLimit: 500000,
				monthlyBudgetUsd: '150.00'
			},
			{
				name: 'Groq Fast Fallback — Llama 3.3 70B',
				provider: 'groq',
				modelId: 'llama-3.3-70b-versatile',
				taskPurpose: 'general',
				isDefault: true,
				fallbackPriority: 20,
				isEnabled: true,
				temperature: '0.30',
				maxTokens: 2048,
				timeoutMs: 25000,
				dailyTokenLimit: 1000000,
				monthlyBudgetUsd: '75.00'
			}
		]);
	}

	return { rolesCount: dbRoles.length, permissionsCount: dbPerms.length, eq };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	bootstrapSystemMetadata()
		.then((res) => {
			console.log(`System bootstrap complete: ${res.rolesCount} roles, ${res.permissionsCount} permissions.`);
			process.exit(0);
		})
		.catch((err) => {
			console.error('System bootstrap failed:', err);
			process.exit(1);
		});
}
