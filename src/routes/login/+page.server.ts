import { fail, redirect } from '@sveltejs/kit';
import { AUTH_PASSWORD, AUTH_SECRET, AUTH_USERNAME } from '$app/env/private';
import {
	checkCredentials,
	createSession,
	LoginThrottle,
	safeRedirect,
	SESSION_COOKIE,
	SESSION_MAX_AGE_S
} from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

const throttle = new LoginThrottle();

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.loggedIn) redirect(303, safeRedirect(url.searchParams.get('redirectTo')));
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const form = await request.formData();
		const field = (name: string) => {
			const value = form.get(name);
			return typeof value === 'string' ? value : '';
		};
		const username = field('username');
		const password = field('password');
		const address = getClientAddress();

		if (throttle.isBlocked(address)) {
			return fail(429, {
				username,
				message: 'Liiga palju ebaõnnestunud katseid. Proovi mõne minuti pärast uuesti.'
			});
		}

		const config = { username: AUTH_USERNAME, password: AUTH_PASSWORD, secret: AUTH_SECRET };
		if (!checkCredentials(config, username, password)) {
			throttle.recordFailure(address);
			return fail(400, { username, message: 'Vale kasutajanimi või parool.' });
		}

		throttle.recordSuccess(address);
		cookies.set(SESSION_COOKIE, createSession(config), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: SESSION_MAX_AGE_S
		});
		redirect(303, safeRedirect(url.searchParams.get('redirectTo')));
	}
};
