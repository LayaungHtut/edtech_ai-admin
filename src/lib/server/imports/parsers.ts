import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type { SupportedImportExtension } from '#lib/server/security/file-validation';

export interface ParsedDocumentResult {
	text: string;
	pageCount: number;
	warnings: string[];
}

/**
 * Extracts plain text from validated PDF, DOCX, or TXT buffers using real parsers.
 * Cloudinary is media storage only; document extraction runs server-side here.
 */
export async function extractDocumentText(
	extension: SupportedImportExtension,
	bytes: Uint8Array
): Promise<ParsedDocumentResult> {
	if (extension === 'txt') {
		const decoder = new TextDecoder('utf-8', { fatal: false });
		const text = decoder.decode(bytes).trim();
		return {
			text,
			pageCount: 1,
			warnings: text.length === 0 ? ['TXT document is empty.'] : []
		};
	}

	if (extension === 'docx') {
		const buffer = Buffer.from(bytes);
		const result = await mammoth.extractRawText({ buffer });
		return {
			text: result.value.trim(),
			pageCount: 1,
			warnings: result.messages.map((m) => m.message)
		};
	}

	if (extension === 'pdf') {
		const { totalPages, text } = await extractText(bytes, { mergePages: true });
		const combined = Array.isArray(text) ? text.join('\n\n') : String(text ?? '');
		return {
			text: combined.trim(),
			pageCount: totalPages ?? 1,
			warnings: combined.trim().length === 0 ? ['No selectable text found in PDF.'] : []
		};
	}

	throw new Error(`Unsupported document format: ${String(extension)}`);
}
