export type ConceptRelationshipType =
	| 'PARENT_CHILD'
	| 'PREREQUISITE'
	| 'RELATED_CONCEPT'
	| 'BUILDS_UPON'
	| 'COMMON_CONFUSION';

export interface ConceptEdge {
	id?: string;
	sourceConceptId: string;
	targetConceptId: string;
	relationshipType: ConceptRelationshipType;
	strength?: number;
}

export interface ConceptNodeSummary {
	id: string;
	code: string;
	name: string;
	difficulty: string;
	status: string;
}

export interface RelationshipValidationResult {
	valid: boolean;
	error?: string;
	cyclePath?: string[];
}

const ACYCLIC_RELATIONSHIP_TYPES = new Set<ConceptRelationshipType>([
	'PREREQUISITE',
	'PARENT_CHILD',
	'BUILDS_UPON'
]);

/**
 * Validates adding a directed edge (source -> target) against existing edges.
 * - Rejects self-loops
 * - Rejects exact duplicate (source, target, type)
 * - Enforces DAG acyclicity for PREREQUISITE, PARENT_CHILD, and BUILDS_UPON via DFS
 */
export function validateConceptRelationshipAddition(
	existingEdges: ConceptEdge[],
	candidate: ConceptEdge
): RelationshipValidationResult {
	if (candidate.sourceConceptId === candidate.targetConceptId) {
		return {
			valid: false,
			error: 'A concept cannot have a relationship with itself.'
		};
	}

	const duplicate = existingEdges.some(
		(e) =>
			e.sourceConceptId === candidate.sourceConceptId &&
			e.targetConceptId === candidate.targetConceptId &&
			e.relationshipType === candidate.relationshipType
	);

	if (duplicate) {
		return {
			valid: false,
			error: `Relationship ${candidate.relationshipType} already exists between these concepts.`
		};
	}

	if (!ACYCLIC_RELATIONSHIP_TYPES.has(candidate.relationshipType)) {
		return { valid: true };
	}

	// Build adjacency list for edges of the same acyclic relationship type
	const adjacency = new Map<string, string[]>();
	for (const edge of existingEdges) {
		if (edge.relationshipType !== candidate.relationshipType) continue;
		const list = adjacency.get(edge.sourceConceptId) ?? [];
		list.push(edge.targetConceptId);
		adjacency.set(edge.sourceConceptId, list);
	}

	// Adding (source -> target) creates a cycle iff source is reachable from target
	const visited = new Set<string>();
	const path: string[] = [];

	function dfs(current: string): boolean {
		if (current === candidate.sourceConceptId) {
			path.push(current);
			return true;
		}
		if (visited.has(current)) return false;
		visited.add(current);
		path.push(current);

		const neighbors = adjacency.get(current) ?? [];
		for (const next of neighbors) {
			if (dfs(next)) return true;
		}

		path.pop();
		return false;
	}

	if (dfs(candidate.targetConceptId)) {
		const cyclePath = [candidate.sourceConceptId, ...path];
		return {
			valid: false,
			error: `Adding this ${candidate.relationshipType} relationship would create a cycle.`,
			cyclePath
		};
	}

	return { valid: true };
}

/**
 * Serializes concepts and relationships into Cytoscape.js element definitions.
 */
export function toCytoscapeElements(nodes: ConceptNodeSummary[], edges: ConceptEdge[]) {
	return {
		nodes: nodes.map((n) => ({
			data: {
				id: n.id,
				code: n.code,
				label: `${n.code}: ${n.name}`,
				name: n.name,
				difficulty: n.difficulty,
				status: n.status
			}
		})),
		edges: edges.map((e, idx) => ({
			data: {
				id: e.id ?? `${e.sourceConceptId}-${e.relationshipType}-${e.targetConceptId}-${idx}`,
				source: e.sourceConceptId,
				target: e.targetConceptId,
				relationshipType: e.relationshipType,
				strength: e.strength ?? 1
			}
		}))
	};
}
