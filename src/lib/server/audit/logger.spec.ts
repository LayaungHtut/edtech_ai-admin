import { describe, expect, it } from 'vitest';
import { sanitizeAuditPayload } from './logger';

describe('audit log secret redaction', () => {
	it('recursively redacts sensitive keys while preserving non-sensitive audit fields', () => {
		const sanitized = sanitizeAuditPayload({
			email: 'admin@edtech.local',
			passwordHash: 'scrypt$secret',
			apiKey: 'sk-live-123',
			nested: {
				authorization: 'Bearer xyz',
				role: 'platform_admin'
			}
		});

		expect(sanitized).toEqual({
			email: 'admin@edtech.local',
			passwordHash: '[REDACTED]',
			apiKey: '[REDACTED]',
			nested: {
				authorization: '[REDACTED]',
				role: 'platform_admin'
			}
		});
	});
});
