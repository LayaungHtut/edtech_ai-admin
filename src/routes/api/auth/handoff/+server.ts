import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { requireAdmin } from '#lib/server/auth/rbac';
import { issueCrossAppHandoffToken } from '#lib/server/auth/session';
import { jsonError } from '#lib/server/security/http';
import { recordAuditLog } from '#lib/server/audit/logger';

const bodySchema = z.object({
	targetApp: z.enum(['admin', 'teacher', 'student'])
});

export const POST: RequestHandler = async ({ request, locals }) => {
	const actor = requireAdmin(locals);

	const raw = await request.json().catch(() => null);
	const parsed = bodySchema.safeParse(raw);
	if (!parsed.success) {
		return jsonError(400, 'VALIDATION_ERROR', 'Invalid targetApp.', locals.correlationId);
	}

	const handoff = await issueCrossAppHandoffToken(actor.id, parsed.data.targetApp);

	await recordAuditLog({
		actorUserId: actor.id,
		actorRole: actor.roles[0]?.slug ?? null,
		action: 'auth.handoff.issued',
		resourceType: 'auth_handoff_token',
		metadata: { targetApp: parsed.data.targetApp },
		ipAddress: locals.clientIp,
		userAgent: locals.userAgent,
		correlationId: locals.correlationId
	});

	return json({
		token: handoff.rawToken,
		expiresAt: handoff.expiresAt.toISOString(),
		targetApp: parsed.data.targetApp
	});
};
