import { afterEach, describe, expect, it } from 'vitest';
import { createSignedCloudinaryUpload } from './cloudinary';

describe('Cloudinary signed upload generator', () => {
	const origEnv = { ...process.env };

	afterEach(() => {
		process.env = { ...origEnv };
	});

	it('throws when Cloudinary server credentials are missing', () => {
		delete process.env.CLOUDINARY_CLOUD_NAME;
		delete process.env.CLOUDINARY_API_KEY;
		delete process.env.CLOUDINARY_API_SECRET;

		expect(() => createSignedCloudinaryUpload({ resourceType: 'image' })).toThrow(
			/Cloudinary environment variables/
		);
	});

	it('produces deterministic SHA-1 upload signature without leaking apiSecret', () => {
		process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
		process.env.CLOUDINARY_API_KEY = 'key123';
		process.env.CLOUDINARY_API_SECRET = 'super-secret-value';

		const signed = createSignedCloudinaryUpload({
			folder: 'edtech/test',
			resourceType: 'image'
		});

		expect(signed.cloudName).toBe('demo-cloud');
		expect(signed.apiKey).toBe('key123');
		expect(signed.signature).toMatch(/^[a-f0-9]{40}$/);
		expect(JSON.stringify(signed)).not.toContain('super-secret-value');
	});
});
