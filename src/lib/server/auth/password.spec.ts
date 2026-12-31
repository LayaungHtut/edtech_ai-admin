import { describe, expect, it } from 'vitest';
import {
	generateTemporaryPassword,
	hashPassword,
	validatePasswordStrength,
	verifyPassword
} from './password';

describe('password hashing & policy', () => {
	it('hashes and verifies a valid password with unique salts', async () => {
		const h1 = await hashPassword('Correct-Horse-99!');
		const h2 = await hashPassword('Correct-Horse-99!');

		expect(h1).not.toBe(h2);
		expect(h1.startsWith('scrypt$')).toBe(true);
		expect(await verifyPassword('Correct-Horse-99!', h1)).toBe(true);
		expect(await verifyPassword('Wrong-Password-99!', h1)).toBe(false);
	});

	it('rejects malformed stored hashes safely', async () => {
		expect(await verifyPassword('anything', 'invalid-hash')).toBe(false);
	});

	it('enforces strong password rules', () => {
		expect(validatePasswordStrength('short').valid).toBe(false);
		expect(validatePasswordStrength('alllowercase123!').valid).toBe(false);
		expect(validatePasswordStrength('StrongPassw0rd!').valid).toBe(true);
	});

	it('generates strong temporary passwords that satisfy policy', () => {
		const temp = generateTemporaryPassword();
		expect(temp.length).toBeGreaterThanOrEqual(12);
		expect(validatePasswordStrength(temp).valid).toBe(true);
	});
});
