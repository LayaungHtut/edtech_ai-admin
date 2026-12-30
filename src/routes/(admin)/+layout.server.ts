import type { LayoutServerLoad } from './$types';
import { requireAdmin } from '#lib/server/auth/rbac';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = requireAdmin(locals);
	return {
		user
	};
};
