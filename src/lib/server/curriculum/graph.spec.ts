import { describe, expect, it } from 'vitest';
import { toCytoscapeElements, validateConceptRelationshipAddition, type ConceptEdge } from './graph';

describe('concept relationship validation & DAG cycle detection', () => {
	it('rejects self-loops and exact duplicates', () => {
		const selfLoop = validateConceptRelationshipAddition([], {
			sourceConceptId: 'c1',
			targetConceptId: 'c1',
			relationshipType: 'PREREQUISITE'
		});
		expect(selfLoop.valid).toBe(false);

		const existing: ConceptEdge[] = [
			{ sourceConceptId: 'c1', targetConceptId: 'c2', relationshipType: 'PREREQUISITE' }
		];
		const dup = validateConceptRelationshipAddition(existing, {
			sourceConceptId: 'c1',
			targetConceptId: 'c2',
			relationshipType: 'PREREQUISITE'
		});
		expect(dup.valid).toBe(false);
	});

	it('detects direct and transitive cycles in PREREQUISITE graphs', () => {
		const existing: ConceptEdge[] = [
			{ sourceConceptId: 'c1', targetConceptId: 'c2', relationshipType: 'PREREQUISITE' },
			{ sourceConceptId: 'c2', targetConceptId: 'c3', relationshipType: 'PREREQUISITE' }
		];

		const cyclic = validateConceptRelationshipAddition(existing, {
			sourceConceptId: 'c3',
			targetConceptId: 'c1',
			relationshipType: 'PREREQUISITE'
		});
		expect(cyclic.valid).toBe(false);
		expect(cyclic.cyclePath).toEqual(['c3', 'c1', 'c2', 'c3']);

		const acyclic = validateConceptRelationshipAddition(existing, {
			sourceConceptId: 'c1',
			targetConceptId: 'c3',
			relationshipType: 'PREREQUISITE'
		});
		expect(acyclic.valid).toBe(true);
	});

	it('allows symmetric RELATED_CONCEPT edges without false cycle errors', () => {
		const existing: ConceptEdge[] = [
			{ sourceConceptId: 'c1', targetConceptId: 'c2', relationshipType: 'RELATED_CONCEPT' }
		];
		const reverse = validateConceptRelationshipAddition(existing, {
			sourceConceptId: 'c2',
			targetConceptId: 'c1',
			relationshipType: 'RELATED_CONCEPT'
		});
		expect(reverse.valid).toBe(true);
	});

	it('serializes nodes and edges for Cytoscape.js', () => {
		const cy = toCytoscapeElements(
			[{ id: 'c1', code: 'ALG-1', name: 'Linear Equations', difficulty: 'foundational', status: 'published' }],
			[{ id: 'e1', sourceConceptId: 'c1', targetConceptId: 'c2', relationshipType: 'PREREQUISITE' }]
		);
		expect(cy.nodes[0].data.label).toBe('ALG-1: Linear Equations');
		expect(cy.edges[0].data.relationshipType).toBe('PREREQUISITE');
	});
});
