export interface ProposedImportItem {
	itemType:
		| 'chapter'
		| 'topic'
		| 'concept'
		| 'learning_objective'
		| 'relationship'
		| 'teaching_material'
		| 'question';
	proposedPayload: Record<string, unknown>;
	sourceReference: string;
	confidenceScore: number;
}

/**
 * Deterministic structural curriculum extractor from plain text.
 * Identifies candidate chapters, topics, concepts, and learning objectives with line-level source citations.
 * Every output item is staged for human review (never auto-published).
 */
export function extractStructuredProposalsFromText(rawText: string): ProposedImportItem[] {
	const lines = rawText
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter((l) => l.length > 0);

	const items: ProposedImportItem[] = [];
	const chapterRegex = /^(chapter|unit|module)\s+(\d+|[ivx]+)[:.\-\s]+(.+)$/i;
	const topicRegex = /^(topic|section)\s+([\d.]+)[:.\-\s]+(.+)$/i;
	const objectiveRegex = /^(objective|lo|students will|learn to)[:.\-\s]+(.+)$/i;
	const conceptRegex = /^(concept|key idea|definition)[:.\-\s]+(.+)$/i;

	lines.forEach((line, idx) => {
		const ref = `Line ${idx + 1}: "${line.slice(0, 100)}"`;

		const chMatch = line.match(chapterRegex);
		if (chMatch) {
			items.push({
				itemType: 'chapter',
				proposedPayload: { code: `CH-${chMatch[2]}`, title: chMatch[3].trim() },
				sourceReference: ref,
				confidenceScore: 0.9
			});
			return;
		}

		const topMatch = line.match(topicRegex);
		if (topMatch) {
			items.push({
				itemType: 'topic',
				proposedPayload: { code: `TOP-${topMatch[2]}`, title: topMatch[3].trim() },
				sourceReference: ref,
				confidenceScore: 0.88
			});
			return;
		}

		const objMatch = line.match(objectiveRegex);
		if (objMatch) {
			items.push({
				itemType: 'learning_objective',
				proposedPayload: { statement: objMatch[2].trim(), bloomLevel: 'understand' },
				sourceReference: ref,
				confidenceScore: 0.84
			});
			return;
		}

		const conMatch = line.match(conceptRegex);
		if (conMatch) {
			items.push({
				itemType: 'concept',
				proposedPayload: {
					code: `CON-${items.length + 1}`,
					name: conMatch[2].trim(),
					difficulty: 'intermediate',
					estimatedMinutes: 25
				},
				sourceReference: ref,
				confidenceScore: 0.85
			});
		}
	});

	// If no explicit prefixed headings were present, propose top substantive headings as candidate concepts
	if (items.length === 0) {
		lines.slice(0, 8).forEach((line, idx) => {
			if (line.length >= 6 && line.length <= 120) {
				items.push({
					itemType: 'concept',
					proposedPayload: {
						code: `IMP-${idx + 1}`,
						name: line,
						difficulty: 'intermediate',
						estimatedMinutes: 25
					},
					sourceReference: `Line ${idx + 1}: "${line.slice(0, 100)}"`,
					confidenceScore: 0.65
				});
			}
		});
	}

	return items;
}
