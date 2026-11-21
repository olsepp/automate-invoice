import { error, json } from '@sveltejs/kit';
import { getInvoicesWithItem, MeritError } from '#lib/server/merit.ts';
import type { RequestHandler } from './$types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Merit item (ArticleCode) for forest material, sold in tm (tihumeeter). */
const ITEM_CODE = 'metsamat';

/** GET /api/invoices?from=YYYY-MM-DD&to=YYYY-MM-DD → sales invoices with a metsamat line. */
export const GET: RequestHandler = async ({ url }) => {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) {
		error(400, 'Query parameters "from" and "to" must be dates in YYYY-MM-DD format.');
	}
	if (from > to) error(400, '"from" must not be after "to".');

	try {
		return json(await getInvoicesWithItem(ITEM_CODE, from, to));
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API error (${e.status}): ${e.message}`);
		throw e;
	}
};
