import { describe, expect, it } from 'vitest';
import { friendlyError } from './errors.ts';

describe('friendlyError', () => {
	it('explains network failures', () => {
		expect(friendlyError(null, 'Failed to fetch')).toEqual({
			message: "Couldn't reach the app server. Check that it's running.",
			details: 'Failed to fetch'
		});
	});

	it('hides Merit errors behind a friendly sentence', () => {
		const details = 'Merit API error (500): System.NullReferenceException at …';
		expect(friendlyError(502, details)).toEqual({
			message: "Merit didn't respond as expected. Try again in a moment.",
			details
		});
	});

	it('shows 400 messages as they are', () => {
		const details = '"from" must not be after "to".';
		expect(friendlyError(400, details).message).toBe(details);
	});

	it('is generic for anything else', () => {
		expect(friendlyError(500, 'boom')).toEqual({
			message: 'Something went wrong.',
			details: 'boom'
		});
		expect(friendlyError(400, '').message).toBe('Something went wrong.');
	});
});
