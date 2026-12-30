import { randomUUID } from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import {
	ADMIN_SESSION_COOKIE,
	clearSessionCookie,
	validateAdminSession
} from '#lib/server/auth/session';
import { isAdminUser } from '#lib/server/auth/rbac';

const PUBLIC_PATHS = new Set(['/login', '/reset-password', '/auth/handoff']);

function isPublicPath(pathname: string): boolean {
	if (PUBLIC_PATHS.has(pathname)) return true;
	if (pathname.startsWith('/reset-password/')) return true;
	return false;
}

export const handle: Handle = async ({ event, resolve }) => {
	const correlationId = event.request.headers.get('x-correlation-id') ?? randomUUID();
	event.locals.correlationId = correlationId;
	event.locals.user = null;
	event.locals.session = null;
	event.locals.userAgent = event.request.headers.get('user-agent') ?? 'unknown';

	try {
		event.locals.clientIp = event.getClientAddress();
	} catch {
		event.locals.clientIp = 'unknown';
	}

	const rawToken = event.cookies.get(ADMIN_SESSION_COOKIE);
	if (rawToken) {
		const validated = await validateAdminSession(rawToken);
		if (validated && isAdminUser(validated.user)) {
			event.locals.user = validated.user;
			event.locals.session = validated.session;
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	const pathname = event.url.pathname;

	// Fail-closed route guard for Admin pages (API routes return 401/403 JSON in their handlers)
	if (!isPublicPath(pathname) && !pathname.startsWith('/api/')) {
		if (!event.locals.user) {
			const next = encodeURIComponent(pathname + event.url.search);
			redirect(303, `/login?next=${next}`);
		}
	}

	const response = await resolve(event);

	// Security headers
	response.headers.set('x-correlation-id', correlationId);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');

	return response;
};
