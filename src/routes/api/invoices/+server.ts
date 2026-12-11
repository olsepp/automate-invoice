import { error, json } from '@sveltejs/kit';
import { DEFAULT_ITEM, normalizeItemCode } from '#lib/item.ts';
import { getInvoicesWithItem, MeritError } from '#lib/server/merit.ts';
import type { RequestHandler } from './$types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/invoices?from=YYYY-MM-DD&to=YYYY-MM-DD[&item=CODE] → sales invoices with a line for
 * the item (metsamat by default).
 */
export const GET: RequestHandler = async ({ url }) => {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	const rawItem = url.searchParams.get('item');
	const item = rawItem === null ? DEFAULT_ITEM : normalizeItemCode(rawItem);
	if (!item) error(400, 'Päringu parameeter "item" peab olema artikli kood.');
	if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) {
		error(400, 'Päringu parameetrid "from" ja "to" peavad olema kuupäevad kujul YYYY-MM-DD.');
	}
	if (from > to) error(400, '"from" ei tohi olla hilisem kui "to".');

	try {
		return json(await getInvoicesWithItem(item, from, to));
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API viga (${e.status}): ${e.message}`);
		throw e;
	}
};
