# AI Integration Specification

## 1. Architecture Principles

1. **Server-Side Only**: All AI provider calls execute exclusively inside `src/lib/server/ai/`. API keys are read from server environment variables (`OPENROUTER_API_KEY`, `GROQ_API_KEY`) and are never stored in plain text in the database or exposed to the browser.
2. **Provider-Independent Abstraction**: Every provider implements the `AIProviderAdapter` interface (`complete`, `healthCheck`, `estimateCost`) in its own dedicated adapter module.
3. **Supported Providers**:
   - **OpenRouter** (`src/lib/server/ai/adapters/openrouter.ts`): OpenAI-compatible chat completions endpoint (`https://openrouter.ai/api/v1/chat/completions`) with OpenRouter attribution headers (`HTTP-Referer`, `X-Title`) and model routing.
   - **Groq** (`src/lib/server/ai/adapters/groq.ts`): Groq low-latency inference endpoint (`https://api.groq.com/openai/v1/chat/completions`) with Groq-specific model catalog and rate-limit header handling.
   - **UnoRouter**: **Not implemented by default** — per platform policy, UnoRouter will only be added after verifying its official production API contract, authentication scheme, and error semantics.
4. **No Final Mastery Calculation**: AI is strictly barred from computing or mutating final `mastery_records.mastery_score`.
5. **No Auto-Publishing**: AI-generated curriculum proposals always enter `import_review_items` (`pending`) for human review.

---

## 2. Supported AI Tasks

| Task Purpose | Use Case | Structured Output |
| --- | --- | --- |
| `curriculum_extraction` | Extract chapters, topics, concepts, objectives, and candidate prerequisites from parsed document text | Strict Zod-validated JSON |
| `explanation_generation` | Draft candidate explanations/materials for human review | Markdown + Zod metadata |
| `question_generation` | Draft candidate assessment questions & distractors | Strict Zod-validated JSON |
| `misconception_assistance` | Suggest candidate misconception tags for open-ended errors | Strict Zod-validated JSON |
| `feedback_generation` | Draft formative feedback for practice responses | Plain/Markdown text |
| `practice_recommendation` | Rank remediation mode suggestions based on mastery & mistakes | Strict Zod-validated JSON |

---

## 3. Routing, Fallback & Guardrails

1. **Primary + Fallback Chain**: For any `task_purpose`, the router queries enabled `ai_provider_configs` ordered by `is_default DESC, fallback_priority ASC`.
2. **Timeout & Retry**: Each call enforces `AbortSignal.timeout(config.timeout_ms)` (default `30000ms`). On `429`, `5xx`, or timeout, the router logs the failure and automatically tries the next enabled fallback provider config.
3. **Daily Token & Budget Enforcement**: Before dispatching, the router checks today's summed `ai_usage_logs.total_tokens` against `config.daily_token_limit` and rejects/falls back if exceeded.
4. **PII Minimization**: Prompts strip student names, emails, IP addresses, and institution identifiers — sending only anonymized concept context and response content.
5. **Observability**: Every call writes an `ai_usage_logs` record with `provider`, `model_id`, `task_purpose`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `estimated_cost_usd`, `latency_ms`, `status`, `error_code`, and `correlation_id`.
