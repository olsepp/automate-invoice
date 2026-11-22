import { DECLARANT_CODE } from '$app/env/private';
import type { LayoutServerLoad } from './$types';

/**
 * The declarant code is the user's own registry code, shown only to them, so the shell and the
 * export step can show whether the export is set up before anyone clicks.
 */
export const load: LayoutServerLoad = () => ({ declarantCode: DECLARANT_CODE ?? null });
