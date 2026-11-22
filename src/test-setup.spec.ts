import { describe, expect, it } from 'vitest';

describe('test setup', () => {
	it('blocks network requests', () => {
		expect(() => fetch('https://aktiva.merit.ee/api/v2/getinvoices')).toThrow(
			'Tests must not make network requests'
		);
	});
});
