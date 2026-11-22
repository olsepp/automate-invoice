import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	API_ID: { description: 'Merit Aktiva API ID (Settings → API settings).' },
	API_KEY: { description: 'Merit Aktiva API key (Settings → API settings).' },
	DECLARANT_CODE: {
		description:
			'Our registry code, written as Deklarandi_kood in the e-MTA XML export. Optional; only the export needs it.',
		schema: (value) => value?.trim() || undefined
	}
});
