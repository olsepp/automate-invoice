import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

/**
 * POST /logout → forgets the session and goes to the login page. Submitted as a plain form (no
 * enhance), so the full page load also clears the invoice lists cached in the browser.
 */
export const POST: RequestHandler = ({ cookies }) => {
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/login');
};
