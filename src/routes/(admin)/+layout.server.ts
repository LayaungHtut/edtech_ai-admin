import { count, eq } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';
import { db } from '#lib/server/db';
import { users } from '#lib/server/db/schema';
import { requireAdmin } from '#lib/server/auth/rbac';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = requireAdmin(locals);

	const [pending] = await db
		.select({ value: count() })
		.from(users)
		.where(eq(users.status, 'pending_verification'));

	return {
		user,
		pendingApprovalsCount: Number(pending?.value ?? 0)
	};
};
