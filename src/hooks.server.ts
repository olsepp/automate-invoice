import { json, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { AUTH_PASSWORD, AUTH_SECRET, AUTH_USERNAME } from '$app/env/private';
import { SESSION_COOKIE, verifySession } from '#lib/server/auth.ts';

/** Routes reachable without logging in. */
const PUBLIC_ROUTES = new Set(['/login']);

/** Everything except the login page needs a session; API routes answer 401, pages redirect. */
export const handle: Handle = async ({ event, resolve }) => {
	const config = { username: AUTH_USERNAME, password: AUTH_PASSWORD, secret: AUTH_SECRET };
	event.locals.loggedIn = verifySession(config, event.cookies.get(SESSION_COOKIE));

	if (!event.locals.loggedIn && !PUBLIC_ROUTES.has(event.route.id ?? '')) {
		if (event.url.pathname.startsWith('/api/')) {
			return json({ message: 'Sessioon on aegunud. Logi uuesti sisse.' }, { status: 401 });
		}
		// Thrown, not returned: SvelteKit then answers client-side navigations (data requests)
		// with a redirect they understand, and full page loads with a plain 303.
		const target = event.url.pathname + event.url.search;
		redirect(303, target === '/' ? '/login' : `/login?redirectTo=${encodeURIComponent(target)}`);
	}

	const response = await resolve(event);
	// Pages and API answers hold invoice data: keep them out of the browser's caches, so going
	// back after logging out doesn't show them again. (Built assets are served before this hook.)
	response.headers.set('cache-control', 'private, no-store');
	return response;
};
