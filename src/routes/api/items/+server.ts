import { error, json } from '@sveltejs/kit';
import { getItems, MeritError } from '#lib/server/merit.ts';
import type { RequestHandler } from './$types';

/** GET /api/items → the items the company has defined in Merit, sorted by name. */
export const GET: RequestHandler = async () => {
	try {
		return json(await getItems());
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API viga (${e.status}): ${e.message}`);
		throw e;
	}
};
