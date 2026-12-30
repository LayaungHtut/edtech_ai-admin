export const serverEnv = {
	get databaseUrl(): string {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL is not configured');
		return url;
	},
	get authSecret(): string {
		return process.env.AUTH_SECRET?.trim() || 'dev-only-auth-secret-change-in-production-32chars';
	},
	get appUrl(): string {
		return process.env.APP_URL?.trim() || 'http://localhost:5173';
	},
	get authCookieDomain(): string | undefined {
		const v = process.env.AUTH_COOKIE_DOMAIN?.trim();
		return v || undefined;
	},
	get isProduction(): boolean {
		return process.env.NODE_ENV === 'production';
	},
	get cloudinary(): { cloudName: string; apiKey: string; apiSecret: string; configured: boolean } {
		const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
		const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || '';
		const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || '';
		return {
			cloudName,
			apiKey,
			apiSecret,
			configured: Boolean(cloudName && apiKey && apiSecret)
		};
	},
	get aiDefaultProvider(): 'openrouter' | 'groq' {
		return process.env.AI_DEFAULT_PROVIDER?.trim() === 'groq' ? 'groq' : 'openrouter';
	},
	get openRouterApiKey(): string {
		return process.env.OPENROUTER_API_KEY?.trim() || '';
	},
	get groqApiKey(): string {
		return process.env.GROQ_API_KEY?.trim() || '';
	}
};
