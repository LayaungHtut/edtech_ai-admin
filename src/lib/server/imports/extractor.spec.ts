import { describe, expect, it } from 'vitest';
import { extractStructuredProposalsFromText } from './extractor';

describe('curriculum import text extractor', () => {
	it('extracts chapters, topics, objectives, and concepts with line citations', () => {
		const sample = [
			'Chapter 1: Linear Algebra Foundations',
			'Topic 1.1: Vectors and Spaces',
			'Objective: Compute dot products in R^n',
			'Concept: Orthogonal Projection'
		].join('\n');

		const items = extractStructuredProposalsFromText(sample);
		expect(items).toHaveLength(4);
		expect(items.map((i) => i.itemType)).toEqual([
			'chapter',
			'topic',
			'learning_objective',
			'concept'
		]);
		expect(items[0].sourceReference).toContain('Line 1:');
	});
});
