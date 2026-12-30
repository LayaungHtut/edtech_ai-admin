import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { clearSessionCookie, revokeSessionById } from '#lib/server/auth/session';
import { recordAuditLog } from '#lib/server/audit/logger';

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		if (locals.session) {
			await revokeSessionById(locals.session.id, 'user_logout');
			await recordAuditLog({
				actorUserId: locals.user?.id ?? null,
				actorRole: locals.user?.roles[0]?.slug ?? null,
				action: 'auth.logout',
				resourceType: 'session',
				resourceId: locals.session.id,
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});
		}
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};
