import { defineEnvVars } from '@sveltejs/kit/env';

/** The minimum length of AUTH_SECRET, so it can't be guessed. */
const MIN_SECRET_LENGTH = 32;

export const variables = defineEnvVars({
	API_ID: { description: 'Merit Aktiva API ID (Settings → API settings).' },
	API_KEY: { description: 'Merit Aktiva API key (Settings → API settings).' },
	AUTH_USERNAME: {
		description: 'Username (or email) for logging in to the app. There is one user.',
		schema: (value) => {
			const username = value?.trim();
			if (!username) throw new Error('AUTH_USERNAME must be set.');
			return username;
		}
	},
	AUTH_PASSWORD: {
		description: 'Password for logging in to the app. Use a long, random one.',
		schema: (value) => {
			if (!value || value.length < 12) {
				throw new Error('AUTH_PASSWORD must be at least 12 characters.');
			}
			return value;
		}
	},
	AUTH_SECRET: {
		description:
			'Random string that signs the login cookie. Changing it logs everyone out. Generate one with `node -e "console.log(crypto.randomBytes(32).toString(\'base64url\'))"`.',
		schema: (value) => {
			if (!value || value.length < MIN_SECRET_LENGTH) {
				throw new Error(`AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`);
			}
			return value;
		}
	},
	DECLARANT_CODE: {
		description:
			'Our registry code, written as Deklarandi_kood in the e-MTA XML export. Optional; only the export needs it.',
		schema: (value) => value?.trim() || undefined
	}
});
