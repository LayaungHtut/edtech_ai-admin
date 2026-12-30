import { fail } from '@sveltejs/kit';
import { asc, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { aiProviderConfigs, aiUsageLogs } from '#lib/server/db/schema';
import { PERMISSIONS, requirePermission } from '#lib/server/auth/rbac';
import { aiProviderConfigSchema } from '#lib/schemas';
import { getAIProviderAdapter } from '#lib/server/ai/router';
import { recordAuditLog } from '#lib/server/audit/logger';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, PERMISSIONS.AI_READ);

	const [configs, recentLogs] = await Promise.all([
		db
			.select()
			.from(aiProviderConfigs)
			.orderBy(asc(aiProviderConfigs.taskPurpose), asc(aiProviderConfigs.fallbackPriority)),
		db.select().from(aiUsageLogs).orderBy(desc(aiUsageLogs.createdAt)).limit(40)
	]);

	return {
		configs,
		recentLogs,
		envStatus: {
			openrouterConfigured: getAIProviderAdapter('openrouter').isConfigured(),
			groqConfigured: getAIProviderAdapter('groq').isConfigured()
		}
	};
};

export const actions: Actions = {
	createConfig: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.AI_MANAGE);
		const fd = await request.formData();

		const parsed = aiProviderConfigSchema.safeParse({
			name: fd.get('name'),
			provider: fd.get('provider'),
			modelId: fd.get('modelId'),
			taskPurpose: fd.get('taskPurpose'),
			isDefault: fd.get('isDefault') === 'on',
			fallbackPriority: fd.get('fallbackPriority') || 100,
			isEnabled: fd.get('isEnabled') !== 'off',
			temperature: fd.get('temperature') || 0.3,
			maxTokens: fd.get('maxTokens') || 2048,
			timeoutMs: fd.get('timeoutMs') || 30000,
			dailyTokenLimit: fd.get('dailyTokenLimit') || 500000,
			monthlyBudgetUsd: fd.get('monthlyBudgetUsd') || 100
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid AI provider config.' });
		}

		const [created] = await db
			.insert(aiProviderConfigs)
			.values({
				...parsed.data,
				temperature: parsed.data.temperature.toFixed(2),
				monthlyBudgetUsd: parsed.data.monthlyBudgetUsd.toFixed(2),
				updatedBy: actor.id
			})
			.returning();

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'ai_provider.created',
			resourceType: 'ai_provider_config',
			resourceId: created.id,
			after: { provider: created.provider, modelId: created.modelId, taskPurpose: created.taskPurpose },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Added AI provider config "${created.name}".` };
	},

	toggleEnabled: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.AI_MANAGE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const nextEnabled = fd.get('isEnabled') === 'true';

		await db
			.update(aiProviderConfigs)
			.set({ isEnabled: nextEnabled, updatedBy: actor.id, updatedAt: new Date() })
			.where(eq(aiProviderConfigs.id, id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'ai_provider.toggled',
			resourceType: 'ai_provider_config',
			resourceId: id,
			after: { isEnabled: nextEnabled },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Provider ${nextEnabled ? 'enabled' : 'disabled'}.` };
	},

	healthCheck: async ({ request, locals }) => {
		const actor = requirePermission(locals, PERMISSIONS.AI_MANAGE);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');

		const [cfg] = await db
			.select()
			.from(aiProviderConfigs)
			.where(eq(aiProviderConfigs.id, id))
			.limit(1);
		if (!cfg) return fail(404, { error: 'Provider config not found.' });

		const adapter = getAIProviderAdapter(cfg.provider);
		const result = await adapter.healthCheck(cfg.modelId, Math.min(cfg.timeoutMs, 15000));

		await db
			.update(aiProviderConfigs)
			.set({
				lastHealthStatus: result.status,
				lastHealthCheckAt: new Date(),
				lastHealthLatencyMs: result.latencyMs,
				updatedAt: new Date()
			})
			.where(eq(aiProviderConfigs.id, id));

		await recordAuditLog({
			actorUserId: actor.id,
			actorRole: actor.roles[0]?.slug ?? null,
			action: 'ai_provider.health_checked',
			resourceType: 'ai_provider_config',
			resourceId: id,
			after: { status: result.status, latencyMs: result.latencyMs },
			ipAddress: locals.clientIp,
			userAgent: locals.userAgent,
			correlationId: locals.correlationId
		});

		return { success: true, message: `Health check (${cfg.provider}): ${result.status} — ${result.message}` };
	}
};
