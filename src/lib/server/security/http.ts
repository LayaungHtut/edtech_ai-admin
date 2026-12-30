import { json } from '@sveltejs/kit';

export function jsonError(
	status: number,
	code: string,
	message: string,
	correlationId: string,
	details?: Record<string, unknown>
) {
	return json(
		{
			error: {
				code,
				message,
				correlationId,
				...(details ? { details } : {})
			}
		},
		{ status }
	);
}

export function sanitizeRedirectPath(next: string | null | undefined): string {
	if (!next) return '/';
	if (next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) {
		return next;
	}
	return '/';
}
