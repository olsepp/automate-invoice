import { error, json } from '@sveltejs/kit';
import { DECLARANT_CODE } from '$app/env/private';
import { buildExport, quarterOfRange } from '#lib/emta.ts';
import { DEFAULT_ITEM, normalizeItemCode } from '#lib/item.ts';
import { getInvoices, getInvoicesWithItem, MeritError } from '#lib/server/merit.ts';
import type { RequestHandler } from './$types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/export/emta?from=YYYY-MM-DD&to=YYYY-MM-DD[&item=CODE] → the e-MTA forest transactions
 * notice (MMM section) from the item's lines (metsamat by default) in that range, plus a summary
 * and the skipped invoices.
 * The range must lie within one calendar quarter, because one file covers one quarter.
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
	const quarter = quarterOfRange(from, to);
	if (!quarter) error(400, 'Kuupäevavahemik peab jääma ühe kalendrikvartali sisse.');
	if (!DECLARANT_CODE) {
		error(
			500,
			'DECLARANT_CODE pole määratud. Lisa oma registrikood faili .env ja taaskäivita rakendus.'
		);
	}

	try {
		const list = await getInvoicesWithItem(item, from, to);
		const invoices = await getInvoices(list.map((invoice) => invoice.SIHId));
		return json(buildExport(invoices, quarter, DECLARANT_CODE, item));
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API viga (${e.status}): ${e.message}`);
		throw e;
	}
};
