import { describe, expect, it } from 'vitest';
import {
	computeRecheckImpacts,
	validateProposalApproval,
	type HistoricalReportForRecheck
} from './governance';
import { PERMISSIONS, ROLE_HIERARCHY_RANK, SYSTEM_ROLE_SLUGS } from '#lib/server/auth/rbac';

const makeActor = (slug: string, permissions: string[]): App.AuthenticatedUser => ({
	id: `user-${slug}`,
	email: `${slug}@edtech.local`,
	status: 'active',
	displayName: slug,
	firstName: slug,
	lastName: 'User',
	avatarUrl: null,
	roles: [
		{
			slug,
			name: slug,
			scope: slug === 'teacher' || slug === 'student' ? slug : 'admin',
			hierarchyRank: ROLE_HIERARCHY_RANK[slug] ?? 10,
			institutionId: null
		}
	],
	permissions,
	maxRoleRank: ROLE_HIERARCHY_RANK[slug] ?? 10
});

describe('reasoning workbench governance, validation, and recheck impact', () => {
	const curriculumAdmin = makeActor(SYSTEM_ROLE_SLUGS.CURRICULUM_MANAGER, [
		PERMISSIONS.REASONING_GLOBAL_APPROVE,
		PERMISSIONS.REASONING_MODEL_PUBLISH
	]);
	const teacher = makeActor(SYSTEM_ROLE_SLUGS.TEACHER, [
		PERMISSIONS.REASONING_MODEL_READ,
		PERMISSIONS.REASONING_PROPOSAL_CREATE,
		PERMISSIONS.REASONING_CLASSROOM_REVIEW
	]);

	it('denies unauthorized global approval by teachers while permitting classroom review', () => {
		const globalAttempt = validateProposalApproval({
			actor: teacher,
			scope: 'global',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-1',
			changeType: 'add_terminal_path',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			supportingSourceLocatorId: 'loc-ex5.1-q1',
			requireSourceLocator: true
		});
		expect(globalAttempt.valid).toBe(false);
		expect(globalAttempt.errorCode).toBe('FORBIDDEN');

		const classroomAttempt = validateProposalApproval({
			actor: teacher,
			scope: 'classroom',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-1',
			changeType: 'add_terminal_path',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			supportingSourceLocatorId: 'loc-ex5.1-q1',
			requireSourceLocator: true
		});
		expect(classroomAttempt.valid).toBe(true);
	});

	it('rejects stale approvals when baseModelVersionId does not match currentPublishedVersionId', () => {
		const stale = validateProposalApproval({
			actor: curriculumAdmin,
			scope: 'global',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-2',
			changeType: 'revise_node',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			supportingSourceLocatorId: 'loc-ex5.1-q1',
			requireSourceLocator: true
		});
		expect(stale.valid).toBe(false);
		expect(stale.staleConflict).toBe(true);
		expect(stale.errorCode).toBe('STALE_BASE_VERSION');
	});

	it('validates supporting source locators and referenced node IDs (Exercise 5.1 Q1 terminal path)', () => {
		const missingSource = validateProposalApproval({
			actor: curriculumAdmin,
			scope: 'global',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-1',
			changeType: 'add_terminal_path',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			supportingSourceLocatorId: null,
			requireSourceLocator: true
		});
		expect(missingSource.valid).toBe(false);
		expect(missingSource.errorCode).toBe('MISSING_SOURCE_LOCATOR');

		const badNode = validateProposalApproval({
			actor: curriculumAdmin,
			scope: 'global',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-1',
			changeType: 'link_nodes',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['NON_EXISTENT_NODE'],
			supportingSourceLocatorId: 'loc-ex5.1-q1',
			requireSourceLocator: true
		});
		expect(badNode.valid).toBe(false);
		expect(badNode.errorCode).toBe('INVALID_NODE_REFERENCE');

		// Verified first milestone: Exercise 5.1 Q1 direct terminal multiplication (6 x 4 x 3 = 72)
		const validQ1 = validateProposalApproval({
			actor: curriculumAdmin,
			scope: 'global',
			baseModelVersionId: 'ver-1',
			currentPublishedVersionId: 'ver-1',
			changeType: 'add_terminal_path',
			existingNodeIds: new Set(['COUNT-PRINCIPLE-MULTIPLICATION']),
			referencedTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			supportingSourceLocatorId: 'loc-mm-g12-ch05-ex5.1-q1-p143-pdf4',
			requireSourceLocator: true
		});
		expect(validQ1.valid).toBe(true);
	});

	it('identifies direct, dependent-path, new-branch-candidate, and model-regression recheck impacts', () => {
		const reports: HistoricalReportForRecheck[] = [
			{
				reportId: 'rep-direct',
				questionId: 'q-1',
				modelVersionId: 'ver-1',
				appliedStableNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
				decisionPathTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
				coverageStatus: 'represented'
			},
			{
				reportId: 'rep-dependent',
				questionId: 'q-2',
				modelVersionId: 'ver-1',
				appliedStableNodeIds: ['COUNT-METHOD-PERMUTATION'],
				decisionPathTargetNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION', 'COUNT-METHOD-PERMUTATION'],
				coverageStatus: 'represented'
			},
			{
				reportId: 'rep-gap',
				questionId: 'q-3',
				modelVersionId: 'ver-1',
				appliedStableNodeIds: ['COUNT-STRATEGY-COMPLEMENT'],
				decisionPathTargetNodeIds: [],
				coverageStatus: 'partly_represented'
			},
			{
				reportId: 'rep-other',
				questionId: 'q-4',
				modelVersionId: 'ver-1',
				appliedStableNodeIds: ['COUNT-PRINCIPLE-ADDITION'],
				decisionPathTargetNodeIds: ['COUNT-PRINCIPLE-ADDITION'],
				coverageStatus: 'represented'
			}
		];

		const impacts = computeRecheckImpacts({
			reports,
			changedStableNodeIds: ['COUNT-PRINCIPLE-MULTIPLICATION'],
			edges: [
				{
					sourceStableNodeId: 'COUNT-METHOD-PERMUTATION',
					targetStableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION'
				}
			],
			addedNewBranchOrTerminal: true,
			isModelWideOrRootGateChange: true
		});

		expect(impacts).toEqual([
			{ reportId: 'rep-direct', questionId: 'q-1', reason: 'direct_node_change' },
			{ reportId: 'rep-dependent', questionId: 'q-2', reason: 'dependent_path_change' },
			{ reportId: 'rep-gap', questionId: 'q-3', reason: 'new_branch_candidate' },
			{ reportId: 'rep-other', questionId: 'q-4', reason: 'model_regression' }
		]);
	});
});
