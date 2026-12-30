import { describe, expect, it } from 'vitest';
import { sanitizeAuditPayload } from './logger';

describe('audit log payload sanitization', () => {
	it('redacts passwords, tokens, API keys, and nested secrets', () => {
		const sanitized = sanitizeAuditPayload({
			email: 'admin@example.com',
			passwordHash: 'scrypt$secret',
			apiKey: 'sk-live-1234',
			nested: {
				accessToken: 'tok-abc',
				safeField: 'visible'
			}
		});

		expect(sanitized).toEqual({
			email: 'admin@example.com',
			passwordHash: '[REDACTED]',
			apiKey: '[REDACTED]',
			nested: {
				accessToken: '[REDACTED]',
				safeField: 'visible'
			}
		});
	});
});
