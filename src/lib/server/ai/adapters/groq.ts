import type {
	AICompletionRequest,
	AICompletionResponse,
	AIHealthCheckResult,
	AIProviderAdapter
} from '../types';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

interface GroqCompletionBody {
	choices?: Array<{ message?: { content?: string } }>;
	usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

export class GroqAdapter implements AIProviderAdapter {
	readonly provider = 'groq' as const;

	private getApiKey(): string | undefined {
		return process.env.GROQ_API_KEY?.trim() || undefined;
	}

	isConfigured(): boolean {
		return Boolean(this.getApiKey());
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		const apiKey = this.getApiKey();
		if (!apiKey) {
			throw new Error('GROQ_API_KEY is not configured on the server.');
		}

		const startedAt = Date.now();
		const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${apiKey}`,
				'Content-Type': 'application/json'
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
			throw new Error(`Groq HTTP ${response.status}: ${errText.slice(0, 200)}`);
		}

		const data = (await response.json()) as GroqCompletionBody;
		const content = data.choices?.[0]?.message?.content ?? '';
		const promptTokens = data.usage?.prompt_tokens ?? 0;
		const completionTokens = data.usage?.completion_tokens ?? 0;
		const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;
		const estimatedCostUsd = Number(((promptTokens * 0.0000005 + completionTokens * 0.000001)).toFixed(6));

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
			return { status: 'unhealthy', latencyMs: 0, message: 'GROQ_API_KEY is missing.' };
		}

		const startedAt = Date.now();
		try {
			const res = await fetch(`${GROQ_BASE_URL}/models`, {
				headers: { Authorization: `Bearer ${apiKey}` },
				signal: AbortSignal.timeout(timeoutMs)
			});
			const latencyMs = Date.now() - startedAt;
			if (!res.ok) {
				return { status: 'unhealthy', latencyMs, message: `Groq returned HTTP ${res.status}` };
			}
			return {
				status: latencyMs > 3000 ? 'degraded' : 'healthy',
				latencyMs,
				message: `Groq reachable for model ${modelId}.`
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
