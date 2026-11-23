import { DECLARANT_CODE } from '$app/env/private';
import type { LayoutServerLoad } from './$types';

/**
 * The declarant code is the user's own registry code, shown only to them, so the shell and the
 * export step can show whether the export is set up before anyone clicks. The login page shares
 * this layout, so it is sent only after logging in.
 */
export const load: LayoutServerLoad = ({ locals }) => ({
	loggedIn: locals.loggedIn,
	declarantCode: locals.loggedIn ? (DECLARANT_CODE ?? null) : null
});
