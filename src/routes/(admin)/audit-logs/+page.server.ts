import { and, desc, eq, ilike, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { auditLogs, users } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';

export const load: PageServerLoad = async ({ locals, url }) => {
	requirePermission(locals, PERMISSIONS.AUDIT_READ);

	const action = url.searchParams.get('action')?.trim() ?? '';
	const resourceType = url.searchParams.get('resourceType')?.trim() ?? '';
	const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
	const pageSize = 30;

	const conditions = [];
	if (action) conditions.push(ilike(auditLogs.action, `%${action}%`));
	if (resourceType) conditions.push(eq(auditLogs.resourceType, resourceType));

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const [logs, [{ total }]] = await Promise.all([
		db
			.select({
				id: auditLogs.id,
				action: auditLogs.action,
				resourceType: auditLogs.resourceType,
				resourceId: auditLogs.resourceId,
				actorRole: auditLogs.actorRole,
				actorEmail: users.email,
				beforeJson: auditLogs.beforeJson,
				afterJson: auditLogs.afterJson,
				ipAddress: auditLogs.ipAddress,
				correlationId: auditLogs.correlationId,
				createdAt: auditLogs.createdAt
			})
			.from(auditLogs)
			.leftJoin(users, eq(users.id, auditLogs.actorUserId))
			.where(whereClause)
			.orderBy(desc(auditLogs.createdAt))
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		db
			.select({ total: sql<number>`count(*)::int` })
			.from(auditLogs)
			.where(whereClause)
	]);

	return {
		logs,
		filters: { action, resourceType },
		pagination: {
			page,
			pageSize,
			total,
			totalPages: Math.max(1, Math.ceil(total / pageSize))
		}
	};
};
