import { error } from '@sveltejs/kit';
import { checkInvoice } from '#lib/emta.ts';
import { getInvoice, MeritError } from '#lib/server/merit.ts';
import type { PageServerLoad } from './$types';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params }) => {
	if (!GUID.test(params.id)) error(404, 'Invoice not found.');

	let invoice;
	try {
		invoice = await getInvoice(params.id);
	} catch (e) {
		// Merit answers an unknown id with 400 "Pole sellist arvet." (no such invoice); the id is
		// the only input, so a 400 here means the invoice doesn't exist (any more).
		if (e instanceof MeritError && e.status === 400) error(404, 'Invoice not found.');
		if (e instanceof MeritError) error(502, `Merit API error (${e.status}): ${e.message}`);
		throw e;
	}

	// Checked against the quarter of the invoice date: the quarter it would be exported in.
	return { invoice, skipReason: checkInvoice(invoice) };
};
