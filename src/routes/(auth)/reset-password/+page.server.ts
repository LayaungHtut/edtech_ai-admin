import { fail } from '@sveltejs/kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { passwordResetTokens, users } from '#lib/server/db/schema';
import { completePasswordResetSchema, requestPasswordResetSchema } from '#lib/schemas';
import {
	generateOpaqueToken,
	hashOpaqueToken,
	revokeAllUserSessions
} from '#lib/server/auth/session';
import { hashPassword, validatePasswordStrength } from '#lib/server/auth/password';
import { checkRateLimit } from '#lib/server/security/rate-limit';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ url }) => {
	return {
		token: url.searchParams.get('token') ?? ''
	};
};

export const actions: Actions = {
	requestReset: async ({ request, locals }) => {
		const fd = await request.formData();
		const parsed = requestPasswordResetSchema.safeParse({ email: fd.get('email') });
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid email.' });
		}

		const rate = checkRateLimit(`reset:${locals.clientIp}:${parsed.data.email}`, {
			windowMs: 15 * 60 * 1000,
			maxRequests: 5
		});
		if (!rate.allowed) {
			return fail(429, { error: 'Too many reset requests. Please try again later.' });
		}

		const [user] = await db
			.select({ id: users.id, status: users.status })
			.from(users)
			.where(eq(users.email, parsed.data.email))
			.limit(1);

		if (user && user.status === 'active') {
			const rawToken = generateOpaqueToken();
			const tokenHash = hashOpaqueToken(rawToken);
			const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

			await db.insert(passwordResetTokens).values({
				userId: user.id,
				tokenHash,
				expiresAt
			});

			await recordAuditLog({
				actorUserId: user.id,
				action: 'auth.password_reset.requested',
				resourceType: 'user',
				resourceId: user.id,
				ipAddress: locals.clientIp,
				userAgent: locals.userAgent,
				correlationId: locals.correlationId
			});
		}

		// Always return generic confirmation to avoid account enumeration
		return {
			requested: true,
			message: 'If an active administrator account exists for that email, a reset link has been issued.'
		};
	},

	completeReset: async ({ request, locals }) => {
		const fd = await request.formData();
		const parsed = completePasswordResetSchema.safeParse({
			token: fd.get('token'),
			newPassword: fd.get('newPassword')
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid reset submission.' });
		}

		const strength = validatePasswordStrength(parsed.data.newPassword);
		if (!strength.valid) {
			return fail(400, { error: strength.errors.join(' ') });
		}

		const tokenHash = hashOpaqueToken(parsed.data.token);
		const now = new Date();
		const [tokenRow] = await db
			.select()
			.from(passwordResetTokens)
			.where(
				and(
					eq(passwordResetTokens.tokenHash, tokenHash),
					isNull(passwordResetTokens.usedAt),
					gt(passwordResetTokens.expiresAt, now)
				)
			)
			.limit(1);

		if (!tokenRow) {
			return fail(400, { error: 'Reset token is invalid or has expired.' });
		}

		const newHash = await hashPassword(parsed.data.newPassword);

		await db
			.update(passwordResetTokens)
			.set({ usedAt: now })
			.where(eq(passwordResetTokens.id, tokenRow.id));

		await db
			.update(users)
			.set({
				passwordHash: newHash,
				passwordChangedAt: now,
				failedLoginAttempts: 0,
				lockedUntil: null,
				updatedAt: now
			})
			.where(eq(users.id, tokenRow.userId));

		await revokeAllUserSessions(tokenRow.userId, 'password_reset');

		await recordAuditLog({
			actorUserId: tokenRow.userId,
			action: 'auth.password_reset.completed',
			resourceType: 'user',
			resourceId: tokenRow.userId,
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return {
			completed: true,
			message: 'Password updated successfully. All existing sessions have been revoked.'
		};
	}
};
