import type { RequestHandler } from './$types';
import { requireAdmin } from '#lib/server/auth/rbac';
import { jsonError } from '#lib/server/security/http';

/**
 * Hard role boundary: Admins cannot sign or upload lecture/teaching media.
 * Only the Teacher application owns lecture file & media uploads.
 */
export const POST: RequestHandler = async ({ locals }) => {
	requireAdmin(locals);
	return jsonError(
		403,
		'TEACHER_ONLY_ACTION',
		'Administrators cannot upload lecture or teaching media. Only Teachers own lecture uploads.',
		locals.correlationId
	);
};
