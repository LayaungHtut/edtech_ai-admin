import type {
	AICompletionRequest,
	AICompletionResponse,
	AIHealthCheckResult,
	AIProviderAdapter
} from '../types';

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

interface OpenRouterCompletionBody {
	choices?: Array<{ message?: { content?: string } }>;
	usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

export class OpenRouterAdapter implements AIProviderAdapter {
	readonly provider = 'openrouter' as const;

	private getApiKey(): string | undefined {
		return process.env.OPENROUTER_API_KEY?.trim() || undefined;
	}

	isConfigured(): boolean {
		return Boolean(this.getApiKey());
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		const apiKey = this.getApiKey();
		if (!apiKey) {
			throw new Error('OPENROUTER_API_KEY is not configured on the server.');
		}

		const startedAt = Date.now();
		const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${apiKey}`,
				'Content-Type': 'application/json',
				'HTTP-Referer': process.env.APP_URL ?? 'http://localhost:5173',
				'X-Title': 'EdTech AI Admin Platform'
			},
			body: JSON.stringify({
				model: request.modelId,
				messages: request.messages,
				temperature: request.temperature,
				max_tokens: request.maxTokens,
				...(request.jsonMode ? { response_format: { type: 'json_object' } } : {})
			}),
			signal: AbortSignal.timeout(request.timeoutMs)
		});

		const latencyMs = Date.now() - startedAt;

		if (!response.ok) {
			const errText = await response.text().catch(() => '');
			throw new Error(`OpenRouter HTTP ${response.status}: ${errText.slice(0, 200)}`);
		}

		const data = (await response.json()) as OpenRouterCompletionBody;
		const content = data.choices?.[0]?.message?.content ?? '';
		const promptTokens = data.usage?.prompt_tokens ?? 0;
		const completionTokens = data.usage?.completion_tokens ?? 0;
		const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;

		// Conservative fallback cost estimate when provider omits billing header
		const estimatedCostUsd = Number(((promptTokens * 0.000001 + completionTokens * 0.000003)).toFixed(6));

		return {
			content,
			promptTokens,
			completionTokens,
			totalTokens,
			latencyMs,
			estimatedCostUsd
		};
	}

	async healthCheck(modelId: string, timeoutMs = 10000): Promise<AIHealthCheckResult> {
		const apiKey = this.getApiKey();
		if (!apiKey) {
			return { status: 'unhealthy', latencyMs: 0, message: 'OPENROUTER_API_KEY is missing.' };
		}

		const startedAt = Date.now();
		try {
			const res = await fetch(`${OPENROUTER_BASE_URL}/models`, {
				headers: { Authorization: `Bearer ${apiKey}` },
				signal: AbortSignal.timeout(timeoutMs)
			});
			const latencyMs = Date.now() - startedAt;
			if (!res.ok) {
				return { status: 'unhealthy', latencyMs, message: `OpenRouter returned HTTP ${res.status}` };
			}
			return {
				status: latencyMs > 4000 ? 'degraded' : 'healthy',
				latencyMs,
				message: `OpenRouter reachable for model ${modelId}.`
			};
		} catch (err) {
			return {
				status: 'unhealthy',
				latencyMs: Date.now() - startedAt,
				message: err instanceof Error ? err.message : 'Health check failed'
			};
		}
	}
}
