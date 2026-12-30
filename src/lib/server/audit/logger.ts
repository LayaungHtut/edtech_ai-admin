import { db } from '#lib/server/db';
import { auditLogs } from '#lib/server/db/schema';

const SENSITIVE_KEY_PATTERN =
	/(password|secret|token|apikey|api_key|authorization|cookie|private_key|credential|hash)/i;

/**
 * Recursively redacts any sensitive key from audit payloads before persistence.
 * Ensures secrets are never written to audit_logs.
 */
export function sanitizeAuditPayload(
	value: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
	if (!value) return null;
	const clean: Record<string, unknown> = {};
	for (const [key, val] of Object.entries(value)) {
		if (SENSITIVE_KEY_PATTERN.test(key)) {
			clean[key] = '[REDACTED]';
		} else if (val && typeof val === 'object' && !Array.isArray(val)) {
			clean[key] = sanitizeAuditPayload(val as Record<string, unknown>);
		} else {
			clean[key] = val;
		}
	}
	return clean;
}

export interface AuditEventInput {
	actorUserId?: string | null;
	actorRole?: string | null;
	action: string;
	resourceType: string;
	resourceId?: string | null;
	before?: Record<string, unknown> | null;
	after?: Record<string, unknown> | null;
	metadata?: Record<string, unknown>;
	ipAddress?: string | null;
	userAgent?: string | null;
	correlationId: string;
}

/**
 * Append-only audit log writer. Never updates or deletes audit rows.
 */
export async function recordAuditLog(input: AuditEventInput): Promise<void> {
	await db.insert(auditLogs).values({
		actorUserId: input.actorUserId ?? null,
		actorRole: input.actorRole ?? null,
		action: input.action,
		resourceType: input.resourceType,
		resourceId: input.resourceId ?? null,
		beforeJson: sanitizeAuditPayload(input.before),
		afterJson: sanitizeAuditPayload(input.after),
		metadataJson: sanitizeAuditPayload(input.metadata) ?? {},
		ipAddress: input.ipAddress ?? null,
		userAgent: input.userAgent ?? null,
		correlationId: input.correlationId
	});
}
