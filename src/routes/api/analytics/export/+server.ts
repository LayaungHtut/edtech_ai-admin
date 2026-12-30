import { and, desc, eq, gte, sql } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db';
import { concepts, institutionMemberships, masteryRecords } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { recordAuditLog } from '#lib/server/audit/logger';

function csvEscape(value: unknown): string {
	let str = String(value ?? '');
	// Neutralize spreadsheet formula injection
	if (/^[=+\-@\t\r]/.test(str)) {
		str = `'${str}`;
	}
	if (/[",\n\r]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

export const GET: RequestHandler = async ({ locals, url }) => {
	const actor = requirePermission(locals, PERMISSIONS.ANALYTICS_EXPORT);

	const rangeParam = url.searchParams.get('range') ?? '30d';
	const institutionId = url.searchParams.get('institutionId')?.trim() ?? '';
	const days = rangeParam === '7d' ? 7 : rangeParam === '90d' ? 90 : 30;
	const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

	const rows = institutionId
		? await db
				.select({
					conceptCode: concepts.code,
					conceptName: concepts.name,
					learners: sql<number>`count(distinct ${masteryRecords.studentId})::int`,
					avgMasteryScore: sql<number>`round(avg(${masteryRecords.masteryScore})::numeric, 2)::float`,
					avgConfidence: sql<number>`round(avg(${masteryRecords.confidenceScore})::numeric, 3)::float`
				})
				.from(masteryRecords)
				.innerJoin(concepts, eq(concepts.id, masteryRecords.conceptId))
				.innerJoin(
					institutionMemberships,
					eq(institutionMemberships.userId, masteryRecords.studentId)
				)
				.where(
					and(
						gte(masteryRecords.updatedAt, since),
						eq(institutionMemberships.institutionId, institutionId)
					)
				)
				.groupBy(concepts.id, concepts.code, concepts.name)
				.orderBy(desc(sql`count(distinct ${masteryRecords.studentId})`))
		: await db
				.select({
					conceptCode: concepts.code,
					conceptName: concepts.name,
					learners: sql<number>`count(*)::int`,
					avgMasteryScore: sql<number>`round(avg(${masteryRecords.masteryScore})::numeric, 2)::float`,
					avgConfidence: sql<number>`round(avg(${masteryRecords.confidenceScore})::numeric, 3)::float`
				})
				.from(masteryRecords)
				.innerJoin(concepts, eq(concepts.id, masteryRecords.conceptId))
				.where(and(gte(masteryRecords.updatedAt, since)))
				.groupBy(concepts.id, concepts.code, concepts.name)
				.orderBy(desc(sql`count(*)`));

	const header = ['concept_code', 'concept_name', 'learners', 'avg_mastery_score', 'avg_confidence'];
	const lines = [
		header.join(','),
		...rows.map((r) =>
			[r.conceptCode, r.conceptName, r.learners, r.avgMasteryScore, r.avgConfidence]
				.map(csvEscape)
				.join(',')
		)
	];

	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'analytics.csv.exported',
		resourceType: 'analytics_report',
		metadata: { range: rangeParam, institutionId: institutionId || null, rowCount: rows.length },
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return new Response(lines.join('\r\n'), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="edtech-analytics-${rangeParam}.csv"`,
			'cache-control': 'no-store'
		}
	});
};
