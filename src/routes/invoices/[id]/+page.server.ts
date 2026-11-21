import { error } from '@sveltejs/kit';
import { getInvoice, MeritError } from '#lib/server/merit.ts';
import type { PageServerLoad } from './$types';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params }) => {
	if (!GUID.test(params.id)) error(404, 'Invoice not found.');

	try {
		return { invoice: await getInvoice(params.id) };
	} catch (e) {
		if (e instanceof MeritError) error(502, `Merit API error (${e.status}): ${e.message}`);
		throw e;
	}
};
