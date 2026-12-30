export type SupportedAIProvider = 'openrouter' | 'groq';

export type AITaskPurpose =
	| 'curriculum_extraction'
	| 'explanation_generation'
	| 'question_generation'
	| 'misconception_assistance'
	| 'feedback_generation'
	| 'practice_recommendation'
	| 'general';

export interface AIChatMessage {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

export interface AICompletionRequest {
	modelId: string;
	messages: AIChatMessage[];
	temperature: number;
	maxTokens: number;
	timeoutMs: number;
	jsonMode?: boolean;
}

export interface AICompletionResponse {
	content: string;
	promptTokens: number;
	completionTokens: number;
	totalTokens: number;
	latencyMs: number;
	estimatedCostUsd: number;
}

export interface AIHealthCheckResult {
	status: 'healthy' | 'degraded' | 'unhealthy';
	latencyMs: number;
	message: string;
}

export interface AIProviderAdapter {
	readonly provider: SupportedAIProvider;
	isConfigured(): boolean;
	complete(request: AICompletionRequest): Promise<AICompletionResponse>;
	healthCheck(modelId: string, timeoutMs?: number): Promise<AIHealthCheckResult>;
}
