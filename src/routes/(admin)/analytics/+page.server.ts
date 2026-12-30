import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	academicLevels,
	aiUsageLogs,
	chapters,
	classrooms,
	concepts,
	curricula,
	institutions,
	learningActivityEvents,
	masteryRecords,
	misconceptionTags,
	mistakeRecords,
	retentionSchedules,
	subjects,
	topics
} from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.ANALYTICS_READ);

	const institutionId = url.searchParams.get('institutionId') ?? '';
	const curriculumId = url.searchParams.get('curriculumId') ?? '';
	const subjectId = url.searchParams.get('subjectId') ?? '';
	const academicLevelId = url.searchParams.get('academicLevelId') ?? '';
	const classroomId = url.searchParams.get('classroomId') ?? '';
	const rangeParam = url.searchParams.get('range') ?? '30d';
	const days = rangeParam === '7d' ? 7 : rangeParam === '90d' ? 90 : 30;
	const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

	const activityConditions = [gte(learningActivityEvents.occurredAt, since)];
	if (institutionId) activityConditions.push(eq(learningActivityEvents.institutionId, institutionId));
	if (classroomId) activityConditions.push(eq(learningActivityEvents.classroomId, classroomId));

	const aiConditions = [gte(aiUsageLogs.createdAt, since)];
	if (institutionId) aiConditions.push(eq(aiUsageLogs.institutionId, institutionId));

	const masteryConditions = [];
	if (curriculumId) masteryConditions.push(eq(subjects.curriculumId, curriculumId));
	if (subjectId) masteryConditions.push(eq(chapters.subjectId, subjectId));
	if (academicLevelId) masteryConditions.push(eq(chapters.academicLevelId, academicLevelId));

	const [
		allInstitutions,
		allCurricula,
		allSubjects,
		allLevels,
		allClassrooms,
		eventsByType,
		conceptMasteryAvg,
		topMisconceptions,
		retentionSummary,
		aiByProvider
	] = await Promise.all([
		db.select({ id: institutions.id, name: institutions.name }).from(institutions).orderBy(asc(institutions.name)),
		db.select({ id: curricula.id, name: curricula.name }).from(curricula).orderBy(asc(curricula.name)),
		db.select({ id: subjects.id, name: subjects.name }).from(subjects).orderBy(asc(subjects.name)),
		db.select({ id: academicLevels.id, name: academicLevels.name }).from(academicLevels).orderBy(asc(academicLevels.sortOrder)),
		db.select({ id: classrooms.id, name: classrooms.name }).from(classrooms).orderBy(asc(classrooms.name)),
		db
			.select({
				eventType: learningActivityEvents.eventType,
				total: sql<number>`count(*)::int`
			})
			.from(learningActivityEvents)
			.where(and(...activityConditions))
			.groupBy(learningActivityEvents.eventType),
		db
			.select({
				conceptCode: concepts.code,
				conceptName: concepts.name,
				avgScore: sql<number>`round(avg(${masteryRecords.masteryScore})::numeric, 1)::float`,
				learners: sql<number>`count(*)::int`
			})
			.from(masteryRecords)
			.innerJoin(concepts, eq(concepts.id, masteryRecords.conceptId))
			.innerJoin(topics, eq(topics.id, concepts.topicId))
			.innerJoin(chapters, eq(chapters.id, topics.chapterId))
			.innerJoin(subjects, eq(subjects.id, chapters.subjectId))
			.where(masteryConditions.length > 0 ? and(...masteryConditions) : undefined)
			.groupBy(concepts.id, concepts.code, concepts.name)
			.orderBy(desc(sql`count(*)`))
			.limit(12),
		db
			.select({
				code: misconceptionTags.code,
				name: misconceptionTags.name,
				occurrences: sql<number>`count(*)::int`
			})
			.from(mistakeRecords)
			.innerJoin(misconceptionTags, eq(misconceptionTags.id, mistakeRecords.misconceptionTagId))
			.where(gte(mistakeRecords.createdAt, since))
			.groupBy(misconceptionTags.id, misconceptionTags.code, misconceptionTags.name)
			.orderBy(desc(sql`count(*)`))
			.limit(10),
		db
			.select({
				status: retentionSchedules.status,
				total: sql<number>`count(*)::int`
			})
			.from(retentionSchedules)
			.groupBy(retentionSchedules.status),
		db
			.select({
				provider: aiUsageLogs.provider,
				calls: sql<number>`count(*)::int`,
				tokens: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`,
				costUsd: sql<number>`coalesce(sum(${aiUsageLogs.estimatedCostUsd}), 0)::float`
			})
			.from(aiUsageLogs)
			.where(and(...aiConditions))
			.groupBy(aiUsageLogs.provider)
	]);

	return {
		filters: { institutionId, curriculumId, subjectId, academicLevelId, classroomId, range: rangeParam, days },
		institutions: allInstitutions,
		curricula: allCurricula,
		subjects: allSubjects,
		levels: allLevels,
		classrooms: allClassrooms,
		eventsByType,
		conceptMasteryAvg,
		topMisconceptions,
		retentionSummary,
		aiByProvider
	};
};
