import { error, json } from '@sveltejs/kit';
import { DECLARANT_CODE } from '$app/env/private';
import { buildExport } from '#lib/emta.ts';
import { FOREST_MATERIAL_ITEM } from '#lib/invoice.ts';
import { exactQuarter } from '#lib/period.ts';
import { getInvoices, getInvoicesWithItem, MeritError } from '#lib/server/merit.ts';
import type { RequestHandler } from './$types';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/export/emta?from=YYYY-MM-DD&to=YYYY-MM-DD → the e-MTA forest transactions notice
 * (MMM section) for the metsamat invoices in that range, plus a summary and the skipped invoices.
 * The range must be exactly one calendar quarter, because one file covers one quarter.
 */
export const GET: RequestHandler = async ({ url }) => {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) {
		error(400, 'Päringu parameetrid "from" ja "to" peavad olema kuupäevad kujul YYYY-MM-DD.');
	}
	const quarter = exactQuarter({ from, to });
	if (!quarter) error(400, 'Periood peab olema täpselt üks kalendrikvartal.');
	if (!DECLARANT_CODE) {
		error(
			500,
			'DECLARANT_CODE pole määratud. Lisa oma registrikood faili .env ja taaskäivita rakendus.'
		);
	}

	try {
		const list = await getInvoicesWithItem(FOREST_MATERIAL_ITEM, from, to);
		const invoices = await getInvoices(list.map((invoice) => invoice.SIHId));
		return json(buildExport(invoices, quarter, DECLARANT_CODE));
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API viga (${e.status}): ${e.message}`);
		throw e;
	}
};
