import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function scryptAsync(
	password: string,
	salt: Buffer,
	keylen: number,
	options: { N: number; r: number; p: number }
): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		scrypt(password, salt, keylen, options, (err, derivedKey) => {
			if (err) reject(err);
			else resolve(derivedKey);
		});
	});
}

/**
 * Hashes a plaintext password using Node.js built-in scrypt with a unique random salt.
 * Format: scrypt$N$r$p$saltHex$hashHex
 */
export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(SALT_LENGTH);
	const derived = await scryptAsync(password, salt, KEY_LENGTH, {
		N: SCRYPT_N,
		r: SCRYPT_R,
		p: SCRYPT_P
	});
	return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash using constant-time comparison.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
	const parts = storedHash.split('$');
	if (parts.length !== 6 || parts[0] !== 'scrypt') {
		return false;
	}

	const N = Number(parts[1]);
	const r = Number(parts[2]);
	const p = Number(parts[3]);
	const saltHex = parts[4];
	const hashHex = parts[5];

	if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !saltHex || !hashHex) {
		return false;
	}

	const salt = Buffer.from(saltHex, 'hex');
	const expected = Buffer.from(hashHex, 'hex');

	try {
		const actual = await scryptAsync(password, salt, expected.length, { N, r, p });
		if (actual.length !== expected.length) {
			return false;
		}
		return timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

export interface PasswordPolicyResult {
	valid: boolean;
	errors: string[];
}

export function validatePasswordStrength(password: string): PasswordPolicyResult {
	const errors: string[] = [];
	if (password.length < 12) {
		errors.push('Password must be at least 12 characters long.');
	}
	if (!/[A-Z]/.test(password)) {
		errors.push('Password must include at least one uppercase letter.');
	}
	if (!/[a-z]/.test(password)) {
		errors.push('Password must include at least one lowercase letter.');
	}
	if (!/[0-9]/.test(password)) {
		errors.push('Password must include at least one number.');
	}
	if (!/[^A-Za-z0-9]/.test(password)) {
		errors.push('Password must include at least one symbol.');
	}
	return { valid: errors.length === 0, errors };
}

/**
 * Generates a cryptographically strong temporary password guaranteed to satisfy
 * validatePasswordStrength() (uppercase, lowercase, digit, symbol, length >= 12).
 */
export function generateTemporaryPassword(length = 14): string {
	const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
	const lower = 'abcdefghijkmnopqrstuvwxyz';
	const digits = '23456789';
	const symbols = '!@#$%^&*-_';
	const all = upper + lower + digits + symbols;

	const targetLength = Math.max(12, length);
	const chars = [
		upper[randomInt(upper.length)],
		lower[randomInt(lower.length)],
		digits[randomInt(digits.length)],
		symbols[randomInt(symbols.length)]
	];

	while (chars.length < targetLength) {
		chars.push(all[randomInt(all.length)]);
	}

	// Fisher-Yates shuffle using crypto.randomInt
	for (let i = chars.length - 1; i > 0; i--) {
		const j = randomInt(i + 1);
		[chars[i], chars[j]] = [chars[j], chars[i]];
	}

	return chars.join('');
}
