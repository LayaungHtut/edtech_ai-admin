import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db';
import { aiProviderConfigs, aiUsageLogs } from '#lib/server/db/schema';
import { OpenRouterAdapter } from './adapters/openrouter';
import { GroqAdapter } from './adapters/groq';
import type {
	AIChatMessage,
	AICompletionResponse,
	AIProviderAdapter,
	AITaskPurpose,
	SupportedAIProvider
} from './types';

const adapters: Record<SupportedAIProvider, AIProviderAdapter> = {
	openrouter: new OpenRouterAdapter(),
	groq: new GroqAdapter()
};

export function getAIProviderAdapter(provider: SupportedAIProvider): AIProviderAdapter {
	return adapters[provider];
}

export interface RoutedAIRequest {
	taskPurpose: AITaskPurpose;
	messages: AIChatMessage[];
	jsonMode?: boolean;
	actorUserId?: string | null;
	institutionId?: string | null;
	correlationId: string;
}

export interface RoutedAIResult extends AICompletionResponse {
	provider: SupportedAIProvider;
	modelId: string;
	providerConfigId: string;
	usedFallback: boolean;
}

/**
 * Dispatches an AI task through the configured primary + fallback provider chain.
 * Enforces daily token limits, timeouts, and writes ai_usage_logs for every attempt.
 */
export async function executeAITask(
	req: RoutedAIRequest,
	adapterRegistry: Record<SupportedAIProvider, AIProviderAdapter> = adapters
): Promise<RoutedAIResult> {
	const configs = await db
		.select()
		.from(aiProviderConfigs)
		.where(
			and(
				eq(aiProviderConfigs.isEnabled, true),
				eq(aiProviderConfigs.taskPurpose, req.taskPurpose)
			)
		)
		.orderBy(desc(aiProviderConfigs.isDefault), asc(aiProviderConfigs.fallbackPriority));

	const candidateConfigs =
		configs.length > 0
			? configs
			: await db
					.select()
					.from(aiProviderConfigs)
					.where(and(eq(aiProviderConfigs.isEnabled, true), eq(aiProviderConfigs.taskPurpose, 'general')))
					.orderBy(desc(aiProviderConfigs.isDefault), asc(aiProviderConfigs.fallbackPriority));

	if (candidateConfigs.length === 0) {
		throw new Error(`No enabled AI provider configuration found for task "${req.taskPurpose}".`);
	}

	const startOfDayUtc = new Date();
	startOfDayUtc.setUTCHours(0, 0, 0, 0);

	const errors: string[] = [];

	for (let i = 0; i < candidateConfigs.length; i++) {
		const cfg = candidateConfigs[i];
		const adapter = adapterRegistry[cfg.provider];
		const isFallback = i > 0;

		if (!adapter.isConfigured()) {
			errors.push(`${cfg.provider} (${cfg.modelId}): API key not configured`);
			continue;
		}

		// Enforce daily token limit before dispatch
		const [usageAgg] = await db
			.select({
				tokensToday: sql<number>`coalesce(sum(${aiUsageLogs.totalTokens}), 0)::int`
			})
			.from(aiUsageLogs)
			.where(
				and(
					eq(aiUsageLogs.providerConfigId, cfg.id),
					gte(aiUsageLogs.createdAt, startOfDayUtc)
				)
			);

		if ((usageAgg?.tokensToday ?? 0) >= cfg.dailyTokenLimit) {
			await db.insert(aiUsageLogs).values({
				providerConfigId: cfg.id,
				provider: cfg.provider,
				modelId: cfg.modelId,
				taskPurpose: req.taskPurpose,
				actorUserId: req.actorUserId ?? null,
				institutionId: req.institutionId ?? null,
				status: 'rate_limited',
				errorCode: 'DAILY_TOKEN_LIMIT_EXCEEDED',
				correlationId: req.correlationId
			});
			errors.push(`${cfg.provider} (${cfg.modelId}): daily token limit exceeded`);
			continue;
		}

		try {
			const res = await adapter.complete({
				modelId: cfg.modelId,
				messages: req.messages,
				temperature: Number(cfg.temperature),
				maxTokens: cfg.maxTokens,
				timeoutMs: cfg.timeoutMs,
				jsonMode: req.jsonMode
			});

			await db.insert(aiUsageLogs).values({
				providerConfigId: cfg.id,
				provider: cfg.provider,
				modelId: cfg.modelId,
				taskPurpose: req.taskPurpose,
				actorUserId: req.actorUserId ?? null,
				institutionId: req.institutionId ?? null,
				promptTokens: res.promptTokens,
				completionTokens: res.completionTokens,
				totalTokens: res.totalTokens,
				estimatedCostUsd: res.estimatedCostUsd.toFixed(6),
				latencyMs: res.latencyMs,
				status: isFallback ? 'fallback_success' : 'success',
				correlationId: req.correlationId
			});

			return {
				...res,
				provider: cfg.provider,
				modelId: cfg.modelId,
				providerConfigId: cfg.id,
				usedFallback: isFallback
			};
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Unknown provider error';
			const isTimeout = message.toLowerCase().includes('timeout') || message.includes('AbortError');

			await db.insert(aiUsageLogs).values({
				providerConfigId: cfg.id,
				provider: cfg.provider,
				modelId: cfg.modelId,
				taskPurpose: req.taskPurpose,
				actorUserId: req.actorUserId ?? null,
				institutionId: req.institutionId ?? null,
				status: isTimeout ? 'timeout' : 'error',
				errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
				correlationId: req.correlationId
			});

			errors.push(`${cfg.provider} (${cfg.modelId}): ${message}`);
		}
	}

	throw new Error(`All configured AI providers failed for "${req.taskPurpose}": ${errors.join(' | ')}`);
}
