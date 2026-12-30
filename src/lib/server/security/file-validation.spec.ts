import { describe, expect, it } from 'vitest';
import { validateImportFile, validateMediaUploadRequest } from './file-validation';

describe('upload file security validation', () => {
	it('accepts valid PDF, DOCX, and TXT files with matching magic bytes', () => {
		const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
		expect(
			validateImportFile({ fileName: 'syllabus.pdf', mimeType: 'application/pdf', bytes: pdfBytes })
		).toEqual({ valid: true, extension: 'pdf' });

		const docxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]); // PK\x03\x04
		expect(
			validateImportFile({
				fileName: 'outline.docx',
				mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
				bytes: docxBytes
			})
		).toEqual({ valid: true, extension: 'docx' });

		const txtBytes = new TextEncoder().encode('Chapter 1: Algebra');
		expect(
			validateImportFile({ fileName: 'notes.txt', mimeType: 'text/plain', bytes: txtBytes })
		).toEqual({ valid: true, extension: 'txt' });
	});

	it('rejects spoofed extensions and unsupported formats', () => {
		const fakePdf = new TextEncoder().encode('not a real pdf');
		expect(
			validateImportFile({ fileName: 'evil.pdf', mimeType: 'application/pdf', bytes: fakePdf }).valid
		).toBe(false);

		expect(
			validateImportFile({
				fileName: 'slides.pptx',
				mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
				bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04])
			}).valid
		).toBe(false);
	});

	it('validates media upload MIME types and size limits', () => {
		expect(validateMediaUploadRequest({ mimeType: 'image/png', sizeBytes: 1024 })).toEqual({
			valid: true,
			resourceType: 'image'
		});
		expect(validateMediaUploadRequest({ mimeType: 'application/x-msdownload', sizeBytes: 512 }).valid).toBe(
			false
		);
	});
});
