import { fail } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { platformSettings } from '#lib/server/db/schema';
import { hasPermission, PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { updatePlatformSettingSchema } from '#lib/schemas';
import { recordAuditLog } from '#lib/server/audit/logger';

const SECURITY_RESTRICTED_CATEGORIES = new Set(['security', 'ai', 'files']);

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, PERMISSIONS.SETTINGS_READ);

	const settings = await db
		.select()
		.from(platformSettings)
		.orderBy(asc(platformSettings.category), asc(platformSettings.key));

	return {
		settings
	};
};

export const actions: Actions = {
	update: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.SETTINGS_WRITE);
		const fd = await request.formData();

		const parsed = updatePlatformSettingSchema.safeParse({
			key: fd.get('key'),
			valueJson: fd.get('valueJson'),
			allowClassroomOverride: fd.get('allowClassroomOverride') === 'on',
			allowStudentOverride: fd.get('allowStudentOverride') === 'on'
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid setting payload.' });
		}

		const [existing] = await db
			.select()
			.from(platformSettings)
			.where(eq(platformSettings.key, parsed.data.key))
			.limit(1);
		if (!existing) return fail(404, { error: 'Setting key not found.' });

		if (
			SECURITY_RESTRICTED_CATEGORIES.has(existing.category) &&
			!hasPermission(actor, PERMISSIONS.SETTINGS_SECURITY)
		) {
			return fail(403, { error: 'Modifying security, AI cap, or file policy settings requires Super Admin privileges.' });
		}

		let parsedValue: unknown;
		try {
			parsedValue = JSON.parse(parsed.data.valueJson);
		} catch {
			return fail(400, { error: 'Setting value must be valid JSON.' });
		}

		// Security, AI caps, and file limits are always non-overridable
		const allowClassroom = SECURITY_RESTRICTED_CATEGORIES.has(existing.category)
			? false
			: parsed.data.allowClassroomOverride;
		const allowStudent = SECURITY_RESTRICTED_CATEGORIES.has(existing.category)
			? false
			: parsed.data.allowStudentOverride;

		await db
			.update(platformSettings)
			.set({
				valueJson: parsedValue,
				allowClassroomOverride: allowClassroom,
				allowStudentOverride: allowStudent,
				updatedBy: actor.id,
				updatedAt: new Date()
			})
			.where(eq(platformSettings.id, existing.id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'platform_setting.updated',
			resourceType: 'platform_setting',
			resourceId: existing.id,
			before: {
				key: existing.key,
				value: existing.valueJson,
				allowClassroomOverride: existing.allowClassroomOverride,
				allowStudentOverride: existing.allowStudentOverride
			},
			after: {
				key: existing.key,
				value: parsedValue,
				allowClassroomOverride: allowClassroom,
				allowStudentOverride: allowStudent
			},
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Updated setting "${existing.key}".` };
	}
};
