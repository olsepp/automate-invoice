import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	API_ID: { description: 'Merit Aktiva API ID (Settings → API settings).' },
	API_KEY: { description: 'Merit Aktiva API key (Settings → API settings).' }
});
