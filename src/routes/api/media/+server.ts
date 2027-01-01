import type { RequestHandler } from './$types';
import { requireAdmin } from '#lib/server/auth/rbac';
import { jsonError } from '#lib/server/security/http';

/**
 * Hard role boundary: Admins cannot upload or register lecture/teaching media assets.
 */
export const POST: RequestHandler = async ({ locals }) => {
	requireAdmin(locals);
	return jsonError(
		403,
		'TEACHER_ONLY_ACTION',
		'Administrators cannot register lecture media assets. Only Teachers own lecture uploads.',
		locals.correlationId
	);
};

export const DELETE: RequestHandler = async ({ locals }) => {
	requireAdmin(locals);
	return jsonError(
		403,
		'TEACHER_ONLY_ACTION',
		'Administrators cannot mutate Teacher lecture media assets directly.',
		locals.correlationId
	);
};
