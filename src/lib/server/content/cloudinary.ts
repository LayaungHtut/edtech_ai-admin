import { createHash } from 'node:crypto';

export interface SignedCloudinaryUploadParams {
	cloudName: string;
	apiKey: string;
	timestamp: number;
	folder: string;
	publicId?: string;
	signature: string;
	uploadUrl: string;
}

/**
 * Generates server-signed Cloudinary upload parameters using SHA-1 signature per Cloudinary API spec.
 * Never exposes CLOUDINARY_API_SECRET to the client.
 */
export function createSignedCloudinaryUpload(params: {
	folder?: string;
	publicId?: string;
	resourceType?: 'image' | 'video' | 'raw';
}): SignedCloudinaryUploadParams {
	const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
	const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
	const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

	if (!cloudName || !apiKey || !apiSecret) {
		throw new Error('Cloudinary environment variables are not configured on the server.');
	}

	const timestamp = Math.floor(Date.now() / 1000);
	const folder = params.folder ?? process.env.CLOUDINARY_UPLOAD_FOLDER ?? 'edtech-ai/canonical';
	const resourceType = params.resourceType ?? 'image';

	const signableParams: Record<string, string | number> = {
		folder,
		timestamp
	};
	if (params.publicId) {
		signableParams.public_id = params.publicId;
	}

	const canonicalString = Object.keys(signableParams)
		.sort()
		.map((key) => `${key}=${signableParams[key]}`)
		.join('&');

	const signature = createHash('sha1')
		.update(`${canonicalString}${apiSecret}`)
		.digest('hex');

	return {
		cloudName,
		apiKey,
		timestamp,
		folder,
		publicId: params.publicId,
		signature,
		uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`
	};
}
