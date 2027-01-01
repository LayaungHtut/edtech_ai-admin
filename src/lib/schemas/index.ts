import { z } from 'zod';

export const loginSchema = z.object({
	email: z.string().trim().email('Please enter a valid email address.').toLowerCase(),
	password: z.string().min(1, 'Password is required.'),
	next: z.string().optional()
});

export const requestPasswordResetSchema = z.object({
	email: z.string().trim().email('Please enter a valid email address.').toLowerCase()
});

export const completePasswordResetSchema = z.object({
	token: z.string().min(16, 'Invalid reset token.'),
	newPassword: z.string().min(12, 'Password must be at least 12 characters.')
});

export const createUserSchema = z.object({
	email: z.string().trim().email().toLowerCase(),
	password: z.string().optional().default(''),
	autoGeneratePassword: z.boolean().default(false),
	mustChangePassword: z.boolean().default(true),
	firstName: z.string().trim().min(1).max(80),
	lastName: z.string().trim().min(1).max(80),
	displayName: z.string().trim().min(1).max(120).optional(),
	roleSlug: z.string().trim().min(1),
	institutionId: z.string().uuid().optional().nullable()
});

export const updateUserStatusSchema = z.object({
	status: z.enum(['active', 'suspended', 'pending_verification', 'deactivated']),
	reason: z.string().trim().max(500).optional()
});

export const assignRoleSchema = z.object({
	roleSlug: z.string().trim().min(1),
	institutionId: z.string().uuid().optional().nullable()
});

export const createInstitutionSchema = z.object({
	name: z.string().trim().min(2).max(160),
	slug: z
		.string()
		.trim()
		.min(2)
		.max(80)
		.regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens.'),
	type: z.enum(['school', 'district', 'university', 'academy', 'other']),
	country: z.string().trim().min(2).max(80).default('US'),
	timezone: z.string().trim().min(2).max(80).default('UTC'),
	contactEmail: z.string().trim().email().optional().or(z.literal(''))
});

export const updateInstitutionSchema = createInstitutionSchema.extend({
	id: z.string().uuid(),
	status: z.enum(['active', 'inactive', 'suspended']).default('active')
});

export const createClassroomSchema = z.object({
	institutionId: z.string().uuid(),
	curriculumId: z.string().uuid().optional().nullable(),
	subjectId: z.string().uuid().optional().nullable(),
	academicLevelId: z.string().uuid().optional().nullable(),
	name: z.string().trim().min(2).max(160),
	code: z
		.string()
		.trim()
		.min(2)
		.max(40)
		.regex(/^[A-Za-z0-9-_]+$/, 'Class code must be alphanumeric with hyphens or underscores.'),
	term: z.string().trim().max(80).optional().default(''),
	status: z.enum(['active', 'archived']).default('active')
});

export const updateClassroomSchema = createClassroomSchema.extend({
	id: z.string().uuid()
});

export const assignClassroomMemberSchema = z.object({
	classroomId: z.string().uuid(),
	userId: z.string().uuid(),
	role: z.enum(['lead_teacher', 'co_teacher', 'student'])
});

export const createCurriculumSchema = z.object({
	code: z.string().trim().min(2).max(40),
	name: z.string().trim().min(2).max(160),
	description: z.string().trim().max(2000).optional(),
	institutionId: z.string().uuid().optional().nullable()
});

export const createSubjectSchema = z.object({
	curriculumId: z.string().uuid(),
	code: z.string().trim().min(2).max(40),
	name: z.string().trim().min(2).max(120),
	description: z.string().trim().max(1000).optional(),
	colorHex: z
		.string()
		.regex(/^#[0-9a-fA-F]{6}$/)
		.default('#4F46E5')
});

export const createAcademicLevelSchema = z.object({
	curriculumId: z.string().uuid(),
	code: z.string().trim().min(1).max(30),
	name: z.string().trim().min(1).max(100),
	sortOrder: z.coerce.number().int().min(0).default(0)
});

export const createChapterSchema = z.object({
	subjectId: z.string().uuid(),
	academicLevelId: z.string().uuid(),
	code: z.string().trim().min(1).max(40),
	title: z.string().trim().min(2).max(180),
	description: z.string().trim().max(1000).optional(),
	sortOrder: z.coerce.number().int().min(0).default(0)
});

export const createTopicSchema = z.object({
	chapterId: z.string().uuid(),
	code: z.string().trim().min(1).max(40),
	title: z.string().trim().min(2).max(180),
	description: z.string().trim().max(1000).optional(),
	sortOrder: z.coerce.number().int().min(0).default(0)
});

export const createConceptSchema = z.object({
	topicId: z.string().uuid(),
	code: z.string().trim().min(2).max(40),
	name: z.string().trim().min(2).max(180),
	description: z.string().trim().max(4000).optional(),
	difficulty: z.enum(['foundational', 'intermediate', 'advanced', 'mastery']).default('intermediate'),
	estimatedMinutes: z.coerce.number().int().min(5).max(300).default(30)
});

export const conceptRelationshipSchema = z.object({
	sourceConceptId: z.string().uuid(),
	targetConceptId: z.string().uuid(),
	relationshipType: z.enum([
		'PARENT_CHILD',
		'PREREQUISITE',
		'RELATED_CONCEPT',
		'BUILDS_UPON',
		'COMMON_CONFUSION'
	]),
	strength: z.coerce.number().min(0).max(1).default(1),
	notes: z.string().trim().max(500).optional()
});

export const createTeachingMaterialSchema = z.object({
	conceptId: z.string().uuid(),
	teachingMode: z.enum([
		'visuals',
		'real_life_examples',
		'step_by_step',
		'derivation',
		'example_problems'
	]),
	contentFormat: z
		.enum(['markdown', 'rich_text', 'math_latex', 'worked_example', 'diagram', 'video', 'interactive'])
		.default('markdown'),
	title: z.string().trim().min(2).max(200),
	bodyMarkdown: z.string().trim().min(1)
});

export const aiProviderConfigSchema = z.object({
	name: z.string().trim().min(2).max(120),
	provider: z.enum(['openrouter', 'groq']),
	modelId: z.string().trim().min(2).max(160),
	taskPurpose: z.enum([
		'curriculum_extraction',
		'explanation_generation',
		'question_generation',
		'misconception_assistance',
		'feedback_generation',
		'practice_recommendation',
		'general'
	]),
	isDefault: z.boolean().default(false),
	fallbackPriority: z.coerce.number().int().min(1).max(1000).default(100),
	isEnabled: z.boolean().default(true),
	temperature: z.coerce.number().min(0).max(2).default(0.3),
	maxTokens: z.coerce.number().int().min(64).max(32768).default(2048),
	timeoutMs: z.coerce.number().int().min(1000).max(120000).default(30000),
	dailyTokenLimit: z.coerce.number().int().min(1000).default(500000),
	monthlyBudgetUsd: z.coerce.number().min(0).default(100)
});

export const updatePlatformSettingSchema = z.object({
	key: z.string().trim().min(2),
	valueJson: z.string().min(1),
	allowClassroomOverride: z.boolean(),
	allowStudentOverride: z.boolean()
});

export const chapterAssessmentConfigSchema = z.object({
	chapterId: z.string().uuid(),
	curriculumId: z.string().uuid().optional().nullable(),
	classroomId: z.string().uuid().optional().nullable(),
	foundationAssessmentId: z.string().uuid(),
	foundationAssessmentVersion: z.coerce.number().int().min(1).default(1),
	mazeAssessmentId: z.string().uuid(),
	mazeAssessmentVersion: z.coerce.number().int().min(1).default(1),
	passThresholdPct: z.coerce.number().min(0).max(100).optional().nullable(),
	maxFoundationAttempts: z.coerce.number().int().min(1).max(100).optional().nullable(),
	retryCooldownMinutes: z.coerce.number().int().min(0).max(43200).default(0),
	availableFrom: z.string().optional().nullable(),
	availableUntil: z.string().optional().nullable(),
	feedbackReleasePolicy: z
		.enum(['after_submission', 'after_grading', 'after_due_date', 'never_keys'])
		.default('after_submission'),
	foundationChangePolicy: z
		.enum([
			'preserve_existing_passes',
			'invalidate_on_version_bump',
			'reevaluate_on_threshold_increase'
		])
		.default('preserve_existing_passes'),
	classroomTransferPolicy: z
		.enum(['portable_same_curriculum', 'reverify_target_classroom'])
		.default('reverify_target_classroom'),
	publicationStatus: z
		.enum(['draft', 'in_review', 'published', 'unpublished', 'archived'])
		.default('draft')
});

export const proposalReviewDecisionSchema = z.object({
	proposalId: z.string().uuid(),
	decision: z.enum(['approved', 'rejected', 'revision_requested', 'no_change_needed']),
	reviewerComment: z.string().trim().min(3, 'Please provide a concise reviewer comment.').max(2000)
});

export const createReasoningModelSchema = z.object({
	code: z
		.string()
		.trim()
		.min(3)
		.max(60)
		.regex(/^[A-Z0-9-]+$/, 'Model code must be uppercase alphanumeric with hyphens.'),
	title: z.string().trim().min(3).max(180),
	description: z.string().trim().max(2000).optional().default(''),
	scope: z.enum(['global', 'classroom']).default('global'),
	curriculumId: z.string().uuid().optional().nullable(),
	subjectId: z.string().uuid().optional().nullable(),
	classroomId: z.string().uuid().optional().nullable()
});

export const upsertReasoningNodeSchema = z.object({
	modelVersionId: z.string().uuid(),
	stableNodeId: z
		.string()
		.trim()
		.min(3)
		.max(80)
		.regex(/^[A-Z0-9-]+$/, 'Stable node ID must be uppercase alphanumeric with hyphens.'),
	title: z.string().trim().min(2).max(160),
	kind: z.enum(['principle', 'method', 'condition', 'constraint', 'strategy']),
	definition: z.string().trim().min(5).max(3000),
	appliesWhenText: z.string().optional().default(''),
	doesNotApplyWhenText: z.string().optional().default(''),
	recognitionPrompt: z.string().trim().max(500).optional().nullable(),
	choicesJsonText: z.string().optional().default('[]'),
	allowsTerminalClassification: z.boolean().default(false),
	sourceLocatorId: z.string().uuid().optional().nullable(),
	evidenceRole: z
		.enum(['definition', 'application_example', 'teacher_extension'])
		.default('definition'),
	changeReason: z.string().trim().min(3).max(1000)
});
