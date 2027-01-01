import { describe, expect, it } from 'vitest';
import {
	evaluateFeedbackRelease,
	evaluateMazeEligibility,
	resolveEffectivePassThresholdPct,
	type ChapterAssessmentConfigSnapshot,
	type FoundationAttemptEvidence
} from './eligibility';

const baseConfig: ChapterAssessmentConfigSnapshot = {
	id: 'cfg-1',
	chapterId: 'ch-5',
	curriculumId: 'curr-g12',
	classroomId: 'room-1',
	foundationAssessmentId: 'assess-found-5',
	foundationAssessmentVersion: 2,
	mazeAssessmentId: 'assess-maze-5',
	mazeAssessmentVersion: 1,
	passThresholdPct: 75,
	foundationAssessmentDefaultThresholdPct: 70,
	platformDefaultPassThresholdPct: 70,
	maxFoundationAttempts: 3,
	retryCooldownMinutes: 0,
	availableFrom: null,
	availableUntil: null,
	feedbackReleasePolicy: 'after_submission',
	foundationChangePolicy: 'invalidate_on_version_bump',
	classroomTransferPolicy: 'reverify_target_classroom',
	publicationStatus: 'published'
};

const qualifyingAttempt: FoundationAttemptEvidence = {
	id: 'att-1',
	studentId: 'stu-1',
	assessmentId: 'assess-found-5',
	assessmentVersion: 2,
	classroomId: 'room-1',
	curriculumId: 'curr-g12',
	status: 'graded',
	scorePct: 80,
	serverScored: true,
	thresholdPctAtAttempt: 75,
	submittedAt: new Date('2027-01-01T10:00:00Z'),
	gradedAt: new Date('2027-01-01T10:00:05Z')
};

describe('chapter Foundation -> Maze eligibility contract', () => {
	it('resolves configurable threshold precedence without hardcoded assumptions', () => {
		expect(resolveEffectivePassThresholdPct(82, 70, 65)).toBe(82);
		expect(resolveEffectivePassThresholdPct(null, 72, 65)).toBe(72);
		expect(resolveEffectivePassThresholdPct(null, null, 68)).toBe(68);
	});

	it('evaluates below, equal, and above pass threshold accurately', () => {
		const below = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: baseConfig,
			attempts: [{ ...qualifyingAttempt, scorePct: 74.99 }]
		});
		expect(below.eligible).toBe(false);
		expect(below.rejectedAttemptReasons[0]?.reason).toBe('BELOW_PASS_THRESHOLD');

		const equal = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: baseConfig,
			attempts: [{ ...qualifyingAttempt, scorePct: 75 }]
		});
		expect(equal.eligible).toBe(true);
		expect(equal.qualifyingAttemptId).toBe('att-1');
		expect(equal.grantsMasteryOrRetention).toBe(false);

		const above = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: baseConfig,
			attempts: [qualifyingAttempt]
		});
		expect(above.eligible).toBe(true);
	});

	it('rejects wrong student, wrong assessment, stale version, in-progress, and abandoned attempts', () => {
		const res = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: baseConfig,
			attempts: [
				{ ...qualifyingAttempt, id: 'a-other-stu', studentId: 'stu-2' },
				{ ...qualifyingAttempt, id: 'a-wrong-assess', assessmentId: 'assess-other' },
				{ ...qualifyingAttempt, id: 'a-stale-ver', assessmentVersion: 1 },
				{ ...qualifyingAttempt, id: 'a-in-prog', status: 'in_progress' },
				{ ...qualifyingAttempt, id: 'a-abandoned', status: 'abandoned' }
			]
		});

		expect(res.eligible).toBe(false);
		expect(res.rejectedAttemptReasons.map((r) => r.reason)).toEqual([
			'WRONG_STUDENT',
			'WRONG_ASSESSMENT',
			'STALE_ASSESSMENT_VERSION',
			'ATTEMPT_IN_PROGRESS',
			'ATTEMPT_ABANDONED'
		]);
	});

	it('honors preserve_existing_passes, closed assignments, and classroom transfer policies', () => {
		const preserved = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: { ...baseConfig, foundationChangePolicy: 'preserve_existing_passes', passThresholdPct: 85 },
			attempts: [{ ...qualifyingAttempt, assessmentVersion: 1, scorePct: 76, thresholdPctAtAttempt: 75 }]
		});
		expect(preserved.eligible).toBe(true);

		const closed = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-1',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'closed',
			config: baseConfig,
			attempts: [qualifyingAttempt]
		});
		expect(closed.eligible).toBe(false);
		expect(closed.reasonCode).toBe('ASSIGNMENT_CLOSED');

		const transferBlocked = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-2',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: { ...baseConfig, classroomTransferPolicy: 'reverify_target_classroom' },
			attempts: [qualifyingAttempt]
		});
		expect(transferBlocked.eligible).toBe(false);

		const transferPortable = evaluateMazeEligibility({
			sessionStudentId: 'stu-1',
			targetClassroomId: 'room-2',
			targetCurriculumId: 'curr-g12',
			isEnrolledInScope: true,
			assignmentStatus: 'open',
			config: { ...baseConfig, classroomTransferPolicy: 'portable_same_curriculum' },
			attempts: [qualifyingAttempt]
		});
		expect(transferPortable.eligible).toBe(true);
	});

	it('never leaks answer keys or worked solutions during active attempts', () => {
		const active = evaluateFeedbackRelease({
			attemptStatus: 'in_progress',
			policy: 'after_submission'
		});
		expect(active.releaseExplanations).toBe(false);
		expect(active.releaseAnswerKeysAndSolutions).toBe(false);

		const neverKeys = evaluateFeedbackRelease({
			attemptStatus: 'graded',
			policy: 'never_keys'
		});
		expect(neverKeys.releaseExplanations).toBe(true);
		expect(neverKeys.releaseAnswerKeysAndSolutions).toBe(false);
	});
});
