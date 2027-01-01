export type FeedbackReleasePolicy =
	| 'after_submission'
	| 'after_grading'
	| 'after_due_date'
	| 'never_keys';

export type FoundationChangePolicy =
	| 'preserve_existing_passes'
	| 'invalidate_on_version_bump'
	| 'reevaluate_on_threshold_increase';

export type ClassroomTransferPolicy =
	| 'portable_same_curriculum'
	| 'reverify_target_classroom';

export interface ChapterAssessmentConfigSnapshot {
	id: string;
	chapterId: string;
	curriculumId: string | null;
	classroomId: string | null;
	foundationAssessmentId: string;
	foundationAssessmentVersion: number;
	mazeAssessmentId: string;
	mazeAssessmentVersion: number;
	passThresholdPct: number | null;
	foundationAssessmentDefaultThresholdPct: number | null;
	platformDefaultPassThresholdPct: number;
	maxFoundationAttempts: number | null;
	retryCooldownMinutes: number;
	availableFrom: Date | null;
	availableUntil: Date | null;
	feedbackReleasePolicy: FeedbackReleasePolicy;
	foundationChangePolicy: FoundationChangePolicy;
	classroomTransferPolicy: ClassroomTransferPolicy;
	publicationStatus: 'draft' | 'in_review' | 'published' | 'unpublished' | 'archived';
}

export interface FoundationAttemptEvidence {
	id: string;
	studentId: string;
	assessmentId: string;
	assessmentVersion: number;
	classroomId: string | null;
	curriculumId: string | null;
	status: 'in_progress' | 'submitted' | 'graded' | 'abandoned';
	scorePct: number | null;
	serverScored: boolean;
	thresholdPctAtAttempt?: number | null;
	submittedAt: Date | null;
	gradedAt: Date | null;
}

export interface MazeEligibilityInput {
	sessionStudentId: string;
	targetClassroomId: string | null;
	targetCurriculumId: string | null;
	isEnrolledInScope: boolean;
	assignmentStatus: 'scheduled' | 'open' | 'closed' | 'none';
	config: ChapterAssessmentConfigSnapshot;
	attempts: FoundationAttemptEvidence[];
	now?: Date;
}

export type EligibilityReasonCode =
	| 'ELIGIBLE'
	| 'UNAUTHENTICATED'
	| 'NOT_ENROLLED'
	| 'CONFIG_NOT_PUBLISHED'
	| 'OUTSIDE_AVAILABILITY_WINDOW'
	| 'ASSIGNMENT_CLOSED'
	| 'NO_QUALIFYING_ATTEMPT';

export interface MazeEligibilityResult {
	eligible: boolean;
	reasonCode: EligibilityReasonCode;
	effectivePassThresholdPct: number;
	qualifyingAttemptId: string | null;
	/** Passing is strictly an access condition, never a mastery or retention record. */
	grantsMasteryOrRetention: false;
	rejectedAttemptReasons: Array<{ attemptId: string; reason: string }>;
}

/**
 * Resolves the effective pass threshold without hardcoding an assumed user preference:
 * Chapter config override -> Assessment default -> Platform configurable policy default.
 */
export function resolveEffectivePassThresholdPct(
	configThresholdPct: number | null | undefined,
	assessmentDefaultThresholdPct: number | null | undefined,
	platformDefaultThresholdPct: number
): number {
	if (typeof configThresholdPct === 'number' && Number.isFinite(configThresholdPct)) {
		return configThresholdPct;
	}
	if (
		typeof assessmentDefaultThresholdPct === 'number' &&
		Number.isFinite(assessmentDefaultThresholdPct)
	) {
		return assessmentDefaultThresholdPct;
	}
	return platformDefaultThresholdPct;
}

/**
 * Deterministic, server-side Maze unlock eligibility contract.
 * Enforces session identity, enrollment, publication, availability, assignment state,
 * finalized server-scored attempt, assessment version, threshold, and transfer policies.
 */
export function evaluateMazeEligibility(input: MazeEligibilityInput): MazeEligibilityResult {
	const now = input.now ?? new Date();
	const effectivePassThresholdPct = resolveEffectivePassThresholdPct(
		input.config.passThresholdPct,
		input.config.foundationAssessmentDefaultThresholdPct,
		input.config.platformDefaultPassThresholdPct
	);

	if (!input.sessionStudentId) {
		return {
			eligible: false,
			reasonCode: 'UNAUTHENTICATED',
			effectivePassThresholdPct,
			qualifyingAttemptId: null,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons: []
		};
	}

	if (!input.isEnrolledInScope) {
		return {
			eligible: false,
			reasonCode: 'NOT_ENROLLED',
			effectivePassThresholdPct,
			qualifyingAttemptId: null,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons: []
		};
	}

	if (input.config.publicationStatus !== 'published') {
		return {
			eligible: false,
			reasonCode: 'CONFIG_NOT_PUBLISHED',
			effectivePassThresholdPct,
			qualifyingAttemptId: null,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons: []
		};
	}

	if (
		(input.config.availableFrom && now < input.config.availableFrom) ||
		(input.config.availableUntil && now > input.config.availableUntil)
	) {
		return {
			eligible: false,
			reasonCode: 'OUTSIDE_AVAILABILITY_WINDOW',
			effectivePassThresholdPct,
			qualifyingAttemptId: null,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons: []
		};
	}

	if (input.assignmentStatus === 'closed' || input.assignmentStatus === 'scheduled') {
		return {
			eligible: false,
			reasonCode: 'ASSIGNMENT_CLOSED',
			effectivePassThresholdPct,
			qualifyingAttemptId: null,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons: []
		};
	}

	const rejectedAttemptReasons: Array<{ attemptId: string; reason: string }> = [];

	for (const attempt of input.attempts) {
		if (attempt.studentId !== input.sessionStudentId) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'WRONG_STUDENT' });
			continue;
		}

		if (attempt.assessmentId !== input.config.foundationAssessmentId) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'WRONG_ASSESSMENT' });
			continue;
		}

		if (attempt.status !== 'graded' && attempt.status !== 'submitted') {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: `ATTEMPT_${attempt.status.toUpperCase()}` });
			continue;
		}

		if (!attempt.serverScored || attempt.scorePct === null || !Number.isFinite(attempt.scorePct)) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'NOT_SERVER_SCORED' });
			continue;
		}

		// Classroom transfer policy
		if (
			input.config.classroomTransferPolicy === 'reverify_target_classroom' &&
			input.targetClassroomId &&
			attempt.classroomId !== input.targetClassroomId
		) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'CLASSROOM_MISMATCH' });
			continue;
		}
		if (
			input.config.classroomTransferPolicy === 'portable_same_curriculum' &&
			input.targetCurriculumId &&
			attempt.curriculumId &&
			attempt.curriculumId !== input.targetCurriculumId
		) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'CURRICULUM_MISMATCH' });
			continue;
		}

		// Foundation version & threshold change policy
		const versionMatches = attempt.assessmentVersion === input.config.foundationAssessmentVersion;
		if (
			!versionMatches &&
			input.config.foundationChangePolicy === 'invalidate_on_version_bump'
		) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'STALE_ASSESSMENT_VERSION' });
			continue;
		}

		const requiredThreshold =
			input.config.foundationChangePolicy === 'preserve_existing_passes' &&
			!versionMatches &&
			typeof attempt.thresholdPctAtAttempt === 'number'
				? attempt.thresholdPctAtAttempt
				: effectivePassThresholdPct;

		if (attempt.scorePct < requiredThreshold) {
			rejectedAttemptReasons.push({ attemptId: attempt.id, reason: 'BELOW_PASS_THRESHOLD' });
			continue;
		}

		return {
			eligible: true,
			reasonCode: 'ELIGIBLE',
			effectivePassThresholdPct,
			qualifyingAttemptId: attempt.id,
			grantsMasteryOrRetention: false,
			rejectedAttemptReasons
		};
	}

	return {
		eligible: false,
		reasonCode: 'NO_QUALIFYING_ATTEMPT',
		effectivePassThresholdPct,
		qualifyingAttemptId: null,
		grantsMasteryOrRetention: false,
		rejectedAttemptReasons
	};
}

export interface FeedbackReleaseDecision {
	releaseExplanations: boolean;
	releaseAnswerKeysAndSolutions: boolean;
	reason: string;
}

/**
 * Protects answer keys and worked solutions from leaking during active/in-progress attempts.
 */
export function evaluateFeedbackRelease(params: {
	attemptStatus: 'in_progress' | 'submitted' | 'graded' | 'abandoned';
	policy: FeedbackReleasePolicy;
	dueAt?: Date | null;
	now?: Date;
}): FeedbackReleaseDecision {
	const now = params.now ?? new Date();

	if (params.attemptStatus === 'in_progress' || params.attemptStatus === 'abandoned') {
		return {
			releaseExplanations: false,
			releaseAnswerKeysAndSolutions: false,
			reason: 'Answer keys and worked solutions are never exposed for active or abandoned attempts.'
		};
	}

	if (params.policy === 'never_keys') {
		return {
			releaseExplanations: true,
			releaseAnswerKeysAndSolutions: false,
			reason: 'Policy permits conceptual feedback only; answer keys remain withheld.'
		};
	}

	if (params.policy === 'after_grading' && params.attemptStatus !== 'graded') {
		return {
			releaseExplanations: false,
			releaseAnswerKeysAndSolutions: false,
			reason: 'Feedback releases after server grading completes.'
		};
	}

	if (params.policy === 'after_due_date' && params.dueAt && now < params.dueAt) {
		return {
			releaseExplanations: false,
			releaseAnswerKeysAndSolutions: false,
			reason: 'Feedback and worked solutions release after the assignment due date.'
		};
	}

	return {
		releaseExplanations: true,
		releaseAnswerKeysAndSolutions: true,
		reason: 'Feedback and worked solutions permitted under chapter release policy.'
	};
}
