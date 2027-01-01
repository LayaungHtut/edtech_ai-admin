import { pathToFileURL } from 'node:url';
import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { and, eq } from 'drizzle-orm';
import * as schema from './schema';
import { bootstrapSystemMetadata } from './seed-system';

config({ path: new URL('../../../../.env', import.meta.url) });

/**
 * Idempotent DEVELOPMENT-ONLY Milestone 1 baseline seed for:
 * Myanmar Grade 12 Mathematics -> Chapter 5: Permutations and Combinations
 * - Source document SRC-MM-G12-MATH-CH05-LOCAL-01 + verified locators (incl. Ex 5.1 Q1, p.143 / PDF p.4)
 * - Published reasoning model MM-G12-CH05-COUNTING (v1) with 10 reusable semantic nodes & relationships
 * - Verified assessment question + immutable revision for Exercise 5.1 Q1 (6 x 4 x 3 = 72)
 *
 * Refuses to run when NODE_ENV === 'production'.
 */
export async function seedMilestone1MmG12Ch05(existingAdminId?: string) {
	if (process.env.NODE_ENV === 'production') {
		throw new Error('Refusing to run Milestone 1 development seed in production environment.');
	}

	const databaseUrl = process.env.DATABASE_URL;
	if (!databaseUrl) throw new Error('DATABASE_URL is not set');

	await bootstrapSystemMetadata();
	const db = drizzle(neon(databaseUrl), { schema });

	let adminId = existingAdminId;
	if (!adminId) {
		const [adminUser] = await db
			.select({ id: schema.users.id })
			.from(schema.users)
			.where(eq(schema.users.email, 'superadmin@edtech.local'))
			.limit(1);
		adminId = adminUser?.id;
	}
	if (!adminId) {
		throw new Error(
			'No superadmin@edtech.local account found. Run `npm run db:seed:dev` first.'
		);
	}

	const now = new Date();

	// 1. Curriculum -> Academic Level -> Subject -> Chapter -> Topic -> Concept
	const [insertedCurr] = await db
		.insert(schema.curricula)
		.values({
			code: 'MM-G12-MATH',
			name: 'Myanmar Grade 12 Mathematics',
			description: 'Myanmar national Grade 12 Mathematics curriculum baseline for Milestone 1.',
			status: 'published',
			version: 1,
			publishedAt: now,
			publishedBy: adminId,
			createdBy: adminId
		})
		.onConflictDoNothing({ target: schema.curricula.code })
		.returning();

	const curriculum =
		insertedCurr ??
		(
			await db
				.select()
				.from(schema.curricula)
				.where(eq(schema.curricula.code, 'MM-G12-MATH'))
				.limit(1)
		)[0];

	let [level] = await db
		.select()
		.from(schema.academicLevels)
		.where(
			and(
				eq(schema.academicLevels.curriculumId, curriculum.id),
				eq(schema.academicLevels.code, 'G12')
			)
		)
		.limit(1);
	if (!level) {
		[level] = await db
			.insert(schema.academicLevels)
			.values({
				curriculumId: curriculum.id,
				code: 'G12',
				name: 'Grade 12',
				sortOrder: 12,
				ageMin: 17,
				ageMax: 18
			})
			.returning();
	}

	let [subject] = await db
		.select()
		.from(schema.subjects)
		.where(
			and(
				eq(schema.subjects.curriculumId, curriculum.id),
				eq(schema.subjects.code, 'MATH')
			)
		)
		.limit(1);
	if (!subject) {
		[subject] = await db
			.insert(schema.subjects)
			.values({
				curriculumId: curriculum.id,
				code: 'MATH',
				name: 'Mathematics',
				description: 'Grade 12 Mathematics including Permutations and Combinations',
				colorHex: '#4F46E5',
				sortOrder: 1,
				status: 'published'
			})
			.returning();
	}

	let [chapter] = await db
		.select()
		.from(schema.chapters)
		.where(
			and(
				eq(schema.chapters.subjectId, subject.id),
				eq(schema.chapters.code, 'CH-05')
			)
		)
		.limit(1);
	if (!chapter) {
		[chapter] = await db
			.insert(schema.chapters)
			.values({
				subjectId: subject.id,
				academicLevelId: level.id,
				code: 'CH-05',
				title: 'Chapter 5: Permutations and Combinations',
				description: 'Fundamental counting principles, permutations, constraints, and combinations.',
				sortOrder: 5,
				status: 'published'
			})
			.returning();
	}

	let [topic] = await db
		.select()
		.from(schema.topics)
		.where(and(eq(schema.topics.chapterId, chapter.id), eq(schema.topics.code, 'TOP-5.1')))
		.limit(1);
	if (!topic) {
		[topic] = await db
			.insert(schema.topics)
			.values({
				chapterId: chapter.id,
				code: 'TOP-5.1',
				title: '5.1 The Multiplication and Addition Principles',
				sortOrder: 1,
				status: 'published'
			})
			.returning();
	}

	let [concept] = await db
		.select()
		.from(schema.concepts)
		.where(
			and(
				eq(schema.concepts.topicId, topic.id),
				eq(schema.concepts.code, 'MM-G12-CH05-MULT')
			)
		)
		.limit(1);
	if (!concept) {
		[concept] = await db
			.insert(schema.concepts)
			.values({
				topicId: topic.id,
				code: 'MM-G12-CH05-MULT',
				name: 'The Multiplication Principle',
				slug: 'mm-g12-ch05-multiplication-principle',
				description:
					'Counting a complete task by multiplying the number of choices at each successive stage.',
				difficulty: 'foundational',
				estimatedMinutes: 25,
				status: 'published',
				publishedAt: now,
				createdBy: adminId,
				updatedBy: adminId
			})
			.returning();
	}

	// 2. Canonical Source Document & Source Locators (unknown publisher/edition remain NULL)
	const [insertedDoc] = await db
		.insert(schema.sourceDocuments)
		.values({
			sourceCode: 'SRC-MM-G12-MATH-CH05-LOCAL-01',
			revision: 1,
			storageReference: 'local://Grade_12_Math_Chapter_5_Permutations_and_Combinations.pdf',
			sha256Checksum: '9bfe3de23dec7a2c87351506680e7fc240e4cc1e6bf20b5f0a1c57cbdeb219c9',
			originalFilename: 'Grade_12_Math_Chapter_5_Permutations_and_Combinations.pdf',
			title: 'Myanmar Grade 12 Mathematics — Chapter 5: Permutations and Combinations',
			edition: null,
			publisher: null,
			isbn: null,
			metadataVerified: false,
			pageCount: 27,
			extractionState: 'extracted',
			reviewState: 'verified',
			uploadedBy: adminId,
			reviewedBy: adminId,
			reviewedAt: now
		})
		.onConflictDoNothing({
			target: [schema.sourceDocuments.sourceCode, schema.sourceDocuments.revision]
		})
		.returning();

	const sourceDoc =
		insertedDoc ??
		(
			await db
				.select()
				.from(schema.sourceDocuments)
				.where(
					and(
						eq(schema.sourceDocuments.sourceCode, 'SRC-MM-G12-MATH-CH05-LOCAL-01'),
						eq(schema.sourceDocuments.revision, 1)
					)
				)
				.limit(1)
		)[0];

	async function ensureLocator(spec: {
		pdfPageIndex: number;
		printedPageLabel: string;
		sectionLabel: string;
		itemType: 'definition' | 'theorem' | 'example' | 'exercise' | 'worked_solution' | 'teacher_extension';
		exerciseLabel?: string | null;
		questionLabel?: string | null;
		extractedExcerpt: string;
	}) {
		const existingLocators = await db
			.select()
			.from(schema.sourceLocators)
			.where(
				and(
					eq(schema.sourceLocators.sourceDocumentId, sourceDoc.id),
					eq(schema.sourceLocators.pdfPageIndex, spec.pdfPageIndex),
					eq(schema.sourceLocators.itemType, spec.itemType)
				)
			);
		const match = existingLocators.find(
			(l) =>
				(l.exerciseLabel ?? null) === (spec.exerciseLabel ?? null) &&
				(l.questionLabel ?? null) === (spec.questionLabel ?? null)
		);
		if (match) return match;

		const [created] = await db
			.insert(schema.sourceLocators)
			.values({
				sourceDocumentId: sourceDoc.id,
				sourceRevision: 1,
				pdfPageIndex: spec.pdfPageIndex,
				printedPageLabel: spec.printedPageLabel,
				chapterLabel: 'Chapter 5: Permutations and Combinations',
				sectionLabel: spec.sectionLabel,
				itemType: spec.itemType,
				exerciseLabel: spec.exerciseLabel ?? null,
				questionLabel: spec.questionLabel ?? null,
				extractedExcerpt: spec.extractedExcerpt,
				provenanceOrigin: 'human_verified',
				verifiedBy: adminId,
				verifiedAt: now
			})
			.returning();
		return created;
	}

	const locSec51Mult = await ensureLocator({
		pdfPageIndex: 1,
		printedPageLabel: '140',
		sectionLabel: '5.1 The Multiplication Principle',
		itemType: 'definition',
		extractedExcerpt:
			'If a task consists of successive stages with fixed choice counts at each stage, multiply the stage counts.'
	});
	const locSec51Add = await ensureLocator({
		pdfPageIndex: 2,
		printedPageLabel: '141',
		sectionLabel: '5.1 Counting Principles (Disjoint Cases)',
		itemType: 'definition',
		extractedExcerpt:
			'If a task can be completed through mutually exclusive alternative cases, sum the counts of the disjoint cases.'
	});
	const locEx51Q1 = await ensureLocator({
		pdfPageIndex: 4,
		printedPageLabel: '143',
		sectionLabel: '5.1',
		itemType: 'exercise',
		exerciseLabel: 'Exercise 5.1',
		questionLabel: 'Q1',
		extractedExcerpt:
			'Choose one shirt from 6 types, one pair of pants from 4 types, and one coat from 3 types; any combination is permitted.'
	});
	const locSec52Perm = await ensureLocator({
		pdfPageIndex: 5,
		printedPageLabel: '144',
		sectionLabel: '5.2 Permutations',
		itemType: 'definition',
		extractedExcerpt:
			'Ordered arrangements of distinct objects selected without replacement: P(n, r) = n! / (n - r)!.'
	});
	const locSec53Rep = await ensureLocator({
		pdfPageIndex: 11,
		printedPageLabel: '150',
		sectionLabel: '5.3 Permutations of Repeated Objects and Restrictions',
		itemType: 'definition',
		extractedExcerpt:
			'Permutations involving identical objects, required adjacency (block strategy), and complement counting.'
	});
	const locSec54Comb = await ensureLocator({
		pdfPageIndex: 17,
		printedPageLabel: '156',
		sectionLabel: '5.4 Combinations',
		itemType: 'definition',
		extractedExcerpt:
			'Unordered selections of distinct objects without replacement: C(n, r) = n! / (r!(n - r)!).'
	});

	// 3. Published Reasoning Model MM-G12-CH05-COUNTING (v1) with 10 semantic nodes
	const [insertedModel] = await db
		.insert(schema.reasoningModels)
		.values({
			code: 'MM-G12-CH05-COUNTING',
			title: 'Grade 12 Chapter 5 Counting & Combinatorics Reasoning Network',
			description:
				'Minimal verified mathematical reasoning model separating principles, conditions, methods, constraints, and strategies.',
			scope: 'global',
			curriculumId: curriculum.id,
			subjectId: subject.id,
			createdBy: adminId
		})
		.onConflictDoNothing({ target: schema.reasoningModels.code })
		.returning();

	const model =
		insertedModel ??
		(
			await db
				.select()
				.from(schema.reasoningModels)
				.where(eq(schema.reasoningModels.code, 'MM-G12-CH05-COUNTING'))
				.limit(1)
		)[0];

	let [v1] = await db
		.select()
		.from(schema.reasoningModelVersions)
		.where(
			and(
				eq(schema.reasoningModelVersions.modelId, model.id),
				eq(schema.reasoningModelVersions.versionNumber, 1)
			)
		)
		.limit(1);

	if (!v1) {
		[v1] = await db
			.insert(schema.reasoningModelVersions)
			.values({
				modelId: model.id,
				versionNumber: 1,
				status: 'published',
				changeSummary:
					'Milestone 1 baseline: 10 reusable counting nodes with direct multiplication terminal path.',
				publishedBy: adminId,
				publishedAt: now,
				createdBy: adminId
			})
			.returning();

		await db
			.update(schema.reasoningModels)
			.set({ currentPublishedVersionId: v1.id, updatedAt: now })
			.where(eq(schema.reasoningModels.id, model.id));
	}

	const baselineNodes: Array<typeof schema.reasoningNodeRevisions.$inferInsert> = [
		{
			stableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Multiplication Principle',
			kind: 'principle',
			definition:
				'Count a complete task by multiplying the number of choices at successive stages when the stated stage counts apply to every preceding partial outcome.',
			appliesWhenJson: [
				'One complete outcome requires completing all successive choices/stages.',
				'Each stage has a justified choice count independent of which specific earlier option was picked.',
				'Each stage-choice path maps uniquely to one valid outcome.'
			],
			doesNotApplyWhenJson: [
				'Branch counts vary depending on earlier choices without partitioning into subcases.',
				'Distinct stage-choice sequences produce the same outcome (overcounting without symmetry division).'
			],
			recognitionPrompt: 'Does one complete outcome require making all of these choices in sequence?',
			choicesJson: [
				{
					choiceId: 'direct-multiply',
					label: 'Yes — fixed stage counts with unique correspondence (count directly with Multiplication Principle)',
					requiredEvidence: 'All stages required; fixed counts; unique tuple per outcome',
					targetStableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
					isTerminal: true
				},
				{
					choiceId: 'check-order',
					label: 'Yes — selecting from a shared pool (check whether order matters)',
					requiredEvidence: 'Selections draw from a common set where order/repetition may matter',
					targetStableNodeId: 'COUNT-CONDITION-ORDER',
					isTerminal: false
				},
				{
					choiceId: 'disjoint-cases',
					label: 'No — choose exactly one alternative case',
					requiredEvidence: 'Mutually exclusive exhaustive alternatives',
					targetStableNodeId: 'COUNT-PRINCIPLE-ADDITION',
					isTerminal: false
				}
			],
			allowsTerminalClassification: true,
			sourceRefsJson: [
				{ sourceLocatorId: locSec51Mult.id, evidenceRole: 'definition' },
				{ sourceLocatorId: locEx51Q1.id, evidenceRole: 'application_example' }
			],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline first principle supporting direct terminal classification.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-PRINCIPLE-ADDITION',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Addition Principle (Disjoint Cases)',
			kind: 'principle',
			definition:
				'Count a set of outcomes by partitioning into mutually exclusive, exhaustive cases and summing their counts.',
			appliesWhenJson: [
				'Cases are pairwise disjoint (no outcome belongs to more than one case).',
				'The union of cases covers every valid outcome.'
			],
			doesNotApplyWhenJson: [
				'Cases overlap without subtracting intersections (requires inclusion-exclusion).'
			],
			recognitionPrompt: 'Can the valid outcomes be split into non-overlapping alternative cases?',
			choicesJson: [
				{
					choiceId: 'sum-cases',
					label: 'Yes — sum the disjoint case counts',
					requiredEvidence: 'Mutually exclusive and exhaustive case split',
					targetStableNodeId: 'COUNT-PRINCIPLE-ADDITION',
					isTerminal: true
				}
			],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec51Add.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline first principle.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-CONDITION-ORDER',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Order Matters vs. Order Does Not Matter',
			kind: 'condition',
			definition:
				'Determines whether rearranging the same chosen items creates a distinct outcome or the same outcome.',
			appliesWhenJson: ['Items are selected from a pool into positions, sequences, or subsets.'],
			doesNotApplyWhenJson: ['Categories are inherently distinct slots (e.g., shirt/pants/coat tuple).'],
			recognitionPrompt: 'Does changing the arrangement order of the selected objects create a different outcome?',
			choicesJson: [
				{
					choiceId: 'order-matters',
					label: 'Yes — order matters (check replacement / repeated objects)',
					requiredEvidence: 'Distinct positions, rankings, or sequences',
					targetStableNodeId: 'COUNT-CONDITION-REPLACEMENT',
					isTerminal: false
				},
				{
					choiceId: 'order-does-not-matter',
					label: 'No — order does not matter (unordered selection)',
					requiredEvidence: 'Committee, subset, or group without distinct roles',
					targetStableNodeId: 'COUNT-METHOD-COMB-NO-REP',
					isTerminal: false
				}
			],
			allowsTerminalClassification: false,
			sourceRefsJson: [
				{ sourceLocatorId: locSec52Perm.id, evidenceRole: 'definition' },
				{ sourceLocatorId: locSec54Comb.id, evidenceRole: 'definition' }
			],
			reviewState: 'approved',
			changeReason: 'Core condition distinguishing ordered permutations from unordered combinations.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-CONDITION-REPLACEMENT',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Replacement Allowed vs. Without Replacement',
			kind: 'condition',
			definition:
				'Establishes whether an object may be reused in subsequent choices and whether pool objects are all distinguishable.',
			appliesWhenJson: ['Repeated selections from a finite pool.'],
			doesNotApplyWhenJson: ['No shared pool across stages.'],
			recognitionPrompt: 'Can an item be selected more than once, or are identical objects present?',
			choicesJson: [
				{
					choiceId: 'no-rep-distinct',
					label: 'No replacement and all objects are distinct',
					requiredEvidence: 'Each object used at most once; objects distinguishable',
					targetStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
					isTerminal: false
				},
				{
					choiceId: 'identical-objects',
					label: 'Arranging a multiset containing identical objects',
					requiredEvidence: 'Indistinguishable copies in the arranged collection',
					targetStableNodeId: 'COUNT-METHOD-PERM-REPEATED-OBJECTS',
					isTerminal: false
				},
				{
					choiceId: 'rep-allowed',
					label: 'Replacement allowed (independent fixed count per position)',
					requiredEvidence: 'Full pool available at every stage',
					targetStableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
					isTerminal: false
				}
			],
			allowsTerminalClassification: false,
			sourceRefsJson: [
				{ sourceLocatorId: locSec52Perm.id, evidenceRole: 'definition' },
				{ sourceLocatorId: locSec53Rep.id, evidenceRole: 'definition' }
			],
			reviewState: 'approved',
			changeReason: 'Separates distinct permutations, repeated-object permutations, and direct multiplication.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Permutations Without Replacement P(n, r)',
			kind: 'method',
			definition: 'Counts ordered selections of r distinct objects from n distinct objects: P(n, r) = n! / (n - r)!.',
			appliesWhenJson: ['Order matters.', 'Objects are distinct.', 'No object is repeated.'],
			doesNotApplyWhenJson: ['Order is irrelevant.', 'Repetition is allowed.', 'Objects include identical copies.'],
			recognitionPrompt: null,
			choicesJson: [],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec52Perm.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline method.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-METHOD-COMB-NO-REP',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Combinations Without Replacement C(n, r)',
			kind: 'method',
			definition: 'Counts unordered selections of r distinct objects from n distinct objects: C(n, r) = n! / (r!(n - r)!).',
			appliesWhenJson: ['Order does not matter.', 'Objects are distinct.', 'No replacement.'],
			doesNotApplyWhenJson: ['Order matters.', 'Roles/positions distinguish selected items.'],
			recognitionPrompt: null,
			choicesJson: [],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec54Comb.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline method.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-METHOD-PERM-REPEATED-OBJECTS',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Permutations of Repeated (Identical) Objects',
			kind: 'method',
			definition:
				'Counts distinct linear arrangements of n objects containing indistinguishable groups of sizes n1, n2, ..., nk: n! / (n1! n2! ... nk!).',
			appliesWhenJson: ['All n objects are arranged in order.', 'Some objects are indistinguishable.'],
			doesNotApplyWhenJson: ['All objects are distinct.', 'Only a partial subset of mixed repeated objects is chosen without case splitting.'],
			recognitionPrompt: null,
			choicesJson: [],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec53Rep.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline method.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-CONSTRAINT-ADJACENCY',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Required Adjacency Constraint',
			kind: 'constraint',
			definition: 'A problem restriction requiring specified items to appear consecutively (together) in an arrangement.',
			appliesWhenJson: ['Problem states specified elements must stay together or adjacent.'],
			doesNotApplyWhenJson: ['Problem forbids adjacency (consider gap or complement strategy instead).'],
			recognitionPrompt: 'Must a specific subset of objects remain together as a contiguous group?',
			choicesJson: [
				{
					choiceId: 'apply-block',
					label: 'Yes — apply the Block Strategy',
					requiredEvidence: 'Contiguous grouping required',
					targetStableNodeId: 'COUNT-STRATEGY-BLOCK',
					isTerminal: false
				}
			],
			allowsTerminalClassification: false,
			sourceRefsJson: [{ sourceLocatorId: locSec53Rep.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Separates adjacency constraint from the block strategy used to handle it.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-STRATEGY-BLOCK',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Block (Grouping) Strategy',
			kind: 'strategy',
			definition:
				'Treat required-adjacent items as a single composite block, arrange the blocks and remaining items, then multiply by internal arrangements within the block.',
			appliesWhenJson: ['Required adjacency constraint holds.', 'Internal arrangements within the block are counted accurately.'],
			doesNotApplyWhenJson: ['Forgetting to multiply by internal permutations of distinct items inside the block.'],
			recognitionPrompt: null,
			choicesJson: [],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec53Rep.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline strategy.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		},
		{
			stableNodeId: 'COUNT-STRATEGY-COMPLEMENT',
			modelVersionId: v1.id,
			revisionLabel: 'v1',
			title: 'Complement Counting Strategy',
			kind: 'strategy',
			definition:
				'Count valid outcomes by subtracting the number of forbidden outcomes from the total unrestricted universe: |Valid| = |Total| - |Forbidden|.',
			appliesWhenJson: [
				'The unrestricted total and the complementary forbidden set are both easier to count cleanly than the direct set.'
			],
			doesNotApplyWhenJson: [
				'Conflating single-complement subtraction with multi-condition inclusion-exclusion.'
			],
			recognitionPrompt: null,
			choicesJson: [],
			allowsTerminalClassification: true,
			sourceRefsJson: [{ sourceLocatorId: locSec53Rep.id, evidenceRole: 'definition' }],
			reviewState: 'approved',
			changeReason: 'Milestone 1 baseline strategy.',
			reviewedBy: adminId,
			reviewedAt: now,
			createdBy: adminId
		}
	];

	for (const node of baselineNodes) {
		await db
			.insert(schema.reasoningNodeRevisions)
			.values(node)
			.onConflictDoNothing({
				target: [
					schema.reasoningNodeRevisions.modelVersionId,
					schema.reasoningNodeRevisions.stableNodeId
				]
			});
	}

	const baselineEdges: Array<typeof schema.reasoningNodeRelationships.$inferInsert> = [
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			targetStableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
			relationshipType: 'derived_from',
			notes: 'P(n, r) is derived by multiplying decreasing stage counts n(n-1)...(n-r+1).'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-COMB-NO-REP',
			targetStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			relationshipType: 'derived_from',
			notes: 'C(n, r) = P(n, r) / r! divides out internal ordering of r chosen objects.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-PERM-REPEATED-OBJECTS',
			targetStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			relationshipType: 'derived_from',
			notes: 'Divides n! by factorials of indistinguishable group sizes.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			targetStableNodeId: 'COUNT-CONDITION-ORDER',
			relationshipType: 'requires',
			notes: 'Requires order to matter.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-PERM-NO-REP',
			targetStableNodeId: 'COUNT-CONDITION-REPLACEMENT',
			relationshipType: 'requires',
			notes: 'Requires selection without replacement from distinct objects.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-METHOD-COMB-NO-REP',
			targetStableNodeId: 'COUNT-CONDITION-ORDER',
			relationshipType: 'requires',
			notes: 'Requires order not to matter.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-STRATEGY-BLOCK',
			targetStableNodeId: 'COUNT-CONSTRAINT-ADJACENCY',
			relationshipType: 'applies_with',
			notes: 'Block strategy transforms an adjacency constraint into block + internal permutations.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-STRATEGY-BLOCK',
			targetStableNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
			relationshipType: 'requires',
			notes: 'Multiplies outer block arrangements by inner arrangements.'
		},
		{
			modelVersionId: v1.id,
			sourceStableNodeId: 'COUNT-STRATEGY-COMPLEMENT',
			targetStableNodeId: 'COUNT-PRINCIPLE-ADDITION',
			relationshipType: 'derived_from',
			notes: 'Valid and forbidden outcomes partition the total universe into two disjoint sets.'
		}
	];

	for (const edge of baselineEdges) {
		await db.insert(schema.reasoningNodeRelationships).values(edge).onConflictDoNothing();
	}

	// 4. Verified Milestone 1 Question + Immutable Revision (Exercise 5.1 Q1: 6 x 4 x 3 = 72)
	const q1Prompt =
		'A man has 6 types of shirts, 4 types of pants, and 3 types of coats. In how many ways can he choose an outfit consisting of one shirt, one pair of pants, and one coat if any combination is permitted?';

	let [q1] = await db
		.select()
		.from(schema.assessmentQuestions)
		.where(eq(schema.assessmentQuestions.promptMarkdown, q1Prompt))
		.limit(1);

	if (!q1) {
		[q1] = await db
			.insert(schema.assessmentQuestions)
			.values({
				sourceScope: 'canonical',
				questionType: 'mcq_single',
				promptMarkdown: q1Prompt,
				solutionMarkdown:
					'By the Multiplication Principle, choosing one shirt (6 ways), one pair of pants (4 ways), and one coat (3 ways) yields 6 × 4 × 3 = 72 outfits. No permutation or combination formula is needed.',
				hintsJson: [
					'Does one complete outfit require choosing from all three categories (shirt, pants, coat)?',
					'Multiply the fixed number of choices at each stage: 6 × 4 × 3.'
				],
				difficulty: 'foundational',
				points: '1.00',
				version: 1,
				status: 'published',
				authorId: adminId
			})
			.returning();

		const insertedOpts = await db
			.insert(schema.answerOptions)
			.values([
				{
					questionId: q1.id,
					label: 'A',
					optionMarkdown: '13',
					isCorrect: false,
					feedbackMarkdown: 'Adding 6 + 4 + 3 applies the Addition Principle for alternative choices, not simultaneous selections.',
					sortOrder: 1
				},
				{
					questionId: q1.id,
					label: 'B',
					optionMarkdown: '72',
					isCorrect: true,
					feedbackMarkdown: 'Correct! 6 × 4 × 3 = 72 by the Multiplication Principle.',
					sortOrder: 2
				},
				{
					questionId: q1.id,
					label: 'C',
					optionMarkdown: '36',
					isCorrect: false,
					feedbackMarkdown: 'Check all three stages: 6 shirts, 4 pants, and 3 coats.',
					sortOrder: 3
				},
				{
					questionId: q1.id,
					label: 'D',
					optionMarkdown: '144',
					isCorrect: false,
					feedbackMarkdown: 'Each outfit is a single triple (shirt, pants, coat); no extra ordering factor is needed.',
					sortOrder: 4
				}
			])
			.returning();

		await db
			.insert(schema.questionConceptMappings)
			.values({
				questionId: q1.id,
				conceptId: concept.id,
				weight: '1.00',
				isPrimary: true
			})
			.onConflictDoNothing();

		await db
			.insert(schema.assessmentQuestionRevisions)
			.values({
				questionId: q1.id,
				revisionNumber: 1,
				questionType: 'mcq_single',
				promptMarkdown: q1.promptMarkdown,
				solutionMarkdown: q1.solutionMarkdown,
				optionsSnapshotJson: insertedOpts.map((o) => ({
					optionId: o.id,
					label: o.label,
					optionMarkdown: o.optionMarkdown,
					isCorrect: o.isCorrect,
					feedbackMarkdown: o.feedbackMarkdown
				})),
				sourceLocatorId: locEx51Q1.id,
				changeRationale: 'Milestone 1 verified Exercise 5.1 Question 1 (printed p.143 / PDF p.4).',
				createdBy: adminId
			})
			.onConflictDoNothing();
	}

	return {
		curriculumCode: curriculum.code,
		chapterCode: chapter.code,
		sourceCode: sourceDoc.sourceCode,
		modelCode: model.code,
		modelVersionNumber: v1.versionNumber,
		nodesSeeded: baselineNodes.length,
		questionId: q1.id
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	seedMilestone1MmG12Ch05()
		.then((res) => {
			console.log(
				`Milestone 1 seed complete: ${res.curriculumCode} / ${res.chapterCode} | model ${res.modelCode} v${res.modelVersionNumber} (${res.nodesSeeded} nodes) | source ${res.sourceCode}`
			);
			process.exit(0);
		})
		.catch((err) => {
			console.error('Milestone 1 seed failed:', err);
			process.exit(1);
		});
}
