export type SupportedImportExtension = 'pdf' | 'docx' | 'txt';

export interface FileValidationResult {
	valid: boolean;
	extension?: SupportedImportExtension;
	error?: string;
}

const ALLOWED_IMPORT_MIMES: Record<SupportedImportExtension, Set<string>> = {
	pdf: new Set(['application/pdf']),
	docx: new Set([
		'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
		'application/zip'
	]),
	txt: new Set(['text/plain', 'text/markdown'])
};

const ALLOWED_MEDIA_MIMES = new Set([
	'image/png',
	'image/jpeg',
	'image/webp',
	'image/svg+xml',
	'image/gif',
	'video/mp4',
	'video/webm'
]);

/**
 * Validates curriculum import files using extension, MIME type, size limit, and magic bytes.
 * Only PDF, DOCX, and TXT are supported.
 */
export function validateImportFile(params: {
	fileName: string;
	mimeType: string;
	bytes: Uint8Array;
	maxSizeBytes?: number;
}): FileValidationResult {
	const maxSizeBytes = params.maxSizeBytes ?? 20 * 1024 * 1024; // 20 MB default
	if (params.bytes.byteLength === 0) {
		return { valid: false, error: 'Uploaded file is empty.' };
	}
	if (params.bytes.byteLength > maxSizeBytes) {
		return {
			valid: false,
			error: `File exceeds maximum allowed size of ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`
		};
	}

	const lowerName = params.fileName.trim().toLowerCase();
	const extMatch = lowerName.match(/\.([a-z0-9]+)$/);
	const ext = extMatch?.[1];

	if (ext !== 'pdf' && ext !== 'docx' && ext !== 'txt') {
		return {
			valid: false,
			error: 'Unsupported file format. Only PDF (.pdf), DOCX (.docx), and TXT (.txt) are supported.'
		};
	}

	const normalizedMime = params.mimeType.toLowerCase().split(';')[0].trim();
	if (!ALLOWED_IMPORT_MIMES[ext].has(normalizedMime)) {
		return {
			valid: false,
			error: `MIME type "${normalizedMime}" does not match .${ext} file extension.`
		};
	}

	// Magic-byte verification
	if (ext === 'pdf') {
		const header = Buffer.from(params.bytes.subarray(0, 5)).toString('ascii');
		if (header !== '%PDF-') {
			return { valid: false, error: 'File signature does not match a valid PDF document.' };
		}
	} else if (ext === 'docx') {
		// DOCX is a ZIP container: PK\x03\x04
		if (
			params.bytes.byteLength < 4 ||
			params.bytes[0] !== 0x50 ||
			params.bytes[1] !== 0x4b ||
			params.bytes[2] !== 0x03 ||
			params.bytes[3] !== 0x04
		) {
			return { valid: false, error: 'File signature does not match a valid DOCX archive.' };
		}
	} else if (ext === 'txt') {
		// Reject binary files disguised as .txt by checking for NUL bytes
		const sampleLen = Math.min(params.bytes.byteLength, 4096);
		for (let i = 0; i < sampleLen; i++) {
			if (params.bytes[i] === 0x00) {
				return { valid: false, error: 'Plain text file contains binary NUL bytes.' };
			}
		}
	}

	return { valid: true, extension: ext };
}

export function validateMediaUploadRequest(params: {
	mimeType: string;
	sizeBytes: number;
	maxSizeBytes?: number;
}): { valid: boolean; resourceType?: 'image' | 'video'; error?: string } {
	const maxSizeBytes = params.maxSizeBytes ?? 25 * 1024 * 1024;
	const normalizedMime = params.mimeType.toLowerCase().split(';')[0].trim();

	if (!ALLOWED_MEDIA_MIMES.has(normalizedMime)) {
		return { valid: false, error: `Unsupported media MIME type: ${normalizedMime}` };
	}
	if (params.sizeBytes <= 0 || params.sizeBytes > maxSizeBytes) {
		return {
			valid: false,
			error: `Media file size must be between 1 byte and ${Math.round(maxSizeBytes / (1024 * 1024))} MB.`
		};
	}

	return {
		valid: true,
		resourceType: normalizedMime.startsWith('video/') ? 'video' : 'image'
	};
}
