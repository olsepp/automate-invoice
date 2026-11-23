import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors.ts';

describe('friendlyError', () => {
	it('explains network failures', () => {
		expect(friendlyError(null, 'Failed to fetch')).toEqual({
			message: 'Rakenduse serveriga ei saanud ühendust. Kontrolli, et see töötab.',
			details: 'Failed to fetch'
		});
	});

	it('hides Merit errors behind a friendly sentence', () => {
		const details = 'Merit API viga (500): System.NullReferenceException at …';
		expect(friendlyError(502, details)).toEqual({
			message: 'Merit ei vastanud ootuspäraselt. Proovi hetke pärast uuesti.',
			details
		});
	});

	it('shows 400 messages as they are', () => {
		const details = '"from" ei tohi olla hilisem kui "to".';
		expect(friendlyError(400, details).message).toBe(details);
	});

	it('is generic for anything else', () => {
		expect(friendlyError(500, 'boom')).toEqual({
			message: 'Midagi läks valesti.',
			details: 'boom'
		});
		expect(friendlyError(400, '').message).toBe('Midagi läks valesti.');
	});
});
