import { defineEnvVars } from '@sveltejs/kit/env';

const optionalString = (value: string | undefined): string => value?.trim() ?? '';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Neon PostgreSQL connection string.'
	},
	AUTH_SECRET: {
		description: 'Server-side secret for HMAC signing and session hardening.',
		schema: (value) => value?.trim() || 'dev-only-auth-secret-change-in-production-32chars'
	},
	APP_URL: {
		description: 'Public base URL of the Admin application.',
		schema: (value) => value?.trim() || 'http://localhost:5173'
	},
	AUTH_COOKIE_DOMAIN: {
		description: 'Optional shared parent cookie domain for subdomain SSO.',
		schema: optionalString
	},
	CLOUDINARY_CLOUD_NAME: {
		description: 'Cloudinary cloud name.',
		schema: optionalString
	},
	CLOUDINARY_API_KEY: {
		description: 'Cloudinary API key.',
		schema: optionalString
	},
	CLOUDINARY_API_SECRET: {
		description: 'Cloudinary API secret.',
		schema: optionalString
	},
	AI_DEFAULT_PROVIDER: {
		description: 'Default AI provider (openrouter or groq).',
		schema: (value) => (value?.trim() === 'groq' ? 'groq' : 'openrouter')
	},
	OPENROUTER_API_KEY: {
		description: 'OpenRouter API key.',
		schema: optionalString
	},
	GROQ_API_KEY: {
		description: 'Groq API key.',
		schema: optionalString
	}
});
