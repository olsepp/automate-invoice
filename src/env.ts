import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	MERIT_API_ID: { description: 'Merit Aktiva API ID (Settings → API settings).' },
	MERIT_API_KEY: { description: 'Merit Aktiva API key (Settings → API settings).' }
});
