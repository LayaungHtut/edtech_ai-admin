import { count, eq, gte, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import {
	aiUsageLogs,
	assessmentAttempts,
	assessments,
	classrooms,
	concepts,
	curricula,
	institutions,
	learningActivityEvents,
	masteryRecords,
	practiceSessions,
	roles,
	subjects,
	userRoles,
	users
} from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.DASHBOARD_READ);

	const rangeParam = url.searchParams.get('range') ?? '30d';
	const days = rangeParam === '7d' ? 7 : rangeParam === '90d' ? 90 : 30;
	const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

	const [
		roleCounts,
		[instCount],
		[classroomCount],
		[curriculaCount],
		[subjectsCount],
		[conceptsCount],
		[assessmentsCount],
		[activeSessionsCount],
		[newRegsCount],
		[suspendedCount],
		regTrend,
		activityTrend,
		aiTrend,
		masteryBreakdown,
		assessmentStatusBreakdown
	] = await Promise.all([
		db
			.select({
				scope: roles.scope,
				total: sql<number>`count(distinct ${userRoles.userId})::int`
			})
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.groupBy(roles.scope),
		db.select({ value: count() }).from(institutions),
		db.select({ value: count() }).from(classrooms),
		db.select({ value: count() }).from(curricula),
		db.select({ value: count() }).from(subjects),
		db.select({ value: count() }).from(concepts),
		db.select({ value: count() }).from(assessments),
		db
			.select({ value: count() })
			.from(practiceSessions)
			.where(eq(practiceSessions.status, 'active')),
		db.select({ value: count() }).from(users).where(gte(users.createdAt, since)),
		db.select({ value: count() }).from(users).where(eq(users.status, 'suspended')),
		db
			.select({
				day: sql<string>`to_char(date_trunc('day', ${users.createdAt}), 'YYYY-MM-DD')`,
				total: sql<number>`count(*)::int`
			})
			.from(users)
			.where(gte(users.createdAt, since))
			.groupBy(sql`date_trunc('day', ${users.createdAt})`)
			.orderBy(sql`date_trunc('day', ${users.createdAt})`),
		db
			.select({
				day: sql<string>`to_char(date_trunc('day', ${learningActivityEvents.occurredAt}), 'YYYY-MM-DD')`,
				total: sql<number>`count(*)::int`
			})
			.from(learningActivityEvents)
			.where(gte(learningActivityEvents.occurredAt, since))
			.groupBy(sql`date_trunc('day', ${learningActivityEvents.occurredAt})`)
			.orderBy(sql`date_trunc('day', ${learningActivityEvents.occurredAt})`),
		db
			.select({
				day: sql<string>`to_char(date_trunc('day', ${aiUsageLogs.createdAt}), 'YYYY-MM-DD')`,
				tokens: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`,
				calls: sql<number>`count(*)::int`
			})
			.from(aiUsageLogs)
			.where(gte(aiUsageLogs.createdAt, since))
			.groupBy(sql`date_trunc('day', ${aiUsageLogs.createdAt})`)
			.orderBy(sql`date_trunc('day', ${aiUsageLogs.createdAt})`),
		db
			.select({
				state: masteryRecords.masteryState,
				total: sql<number>`count(*)::int`
			})
			.from(masteryRecords)
			.groupBy(masteryRecords.masteryState),
		db
			.select({
				status: assessmentAttempts.status,
				total: sql<number>`count(*)::int`
			})
			.from(assessmentAttempts)
			.where(gte(assessmentAttempts.startedAt, since))
			.groupBy(assessmentAttempts.status)
	]);

	const scopeMap = new Map(roleCounts.map((r) => [r.scope, r.total]));

	return {
		range: rangeParam,
		days,
		kpis: {
			students: scopeMap.get('student') ?? 0,
			teachers: scopeMap.get('teacher') ?? 0,
			admins: scopeMap.get('admin') ?? 0,
			institutions: Number(instCount?.value ?? 0),
			classrooms: Number(classroomCount?.value ?? 0),
			curricula: Number(curriculaCount?.value ?? 0),
			subjects: Number(subjectsCount?.value ?? 0),
			concepts: Number(conceptsCount?.value ?? 0),
			assessments: Number(assessmentsCount?.value ?? 0),
			activeSessions: Number(activeSessionsCount?.value ?? 0),
			newRegistrations: Number(newRegsCount?.value ?? 0),
			suspendedAccounts: Number(suspendedCount?.value ?? 0)
		},
		trends: {
			registrations: regTrend,
			activity: activityTrend,
			aiUsage: aiTrend,
			masteryBreakdown,
			assessmentStatusBreakdown
		}
	};
};
