import { describe, expect, it } from 'vitest';
import type { EmtaExport } from './emta.ts';
import { clearCachedExport, getCachedExport, setCachedExport } from './export-cache.ts';

const Q3 = { from: '2026-07-01', to: '2026-09-30' };
const Q2 = { from: '2026-04-01', to: '2026-06-30' };

function made(quarter: number): EmtaExport {
	return {
		year: 2026,
		quarter,
		filename: `metsatehingud-2026-Q${quarter}.xml`,
		xml: '<Deklaratsioon/>\n',
		rows: [],
		skipped: [],
		totals: {
			rounded: { quantity: 0, total: 0, vat: 0 },
			exact: { quantity: '0', total: '0', vat: '0' }
		}
	};
}

describe('export cache', () => {
	it('is empty for a period without a file', () => {
		expect(getCachedExport({ from: '2025-01-01', to: '2025-03-31' })).toBeNull();
	});

	it('keeps a file per period until it is cleared', () => {
		const q3 = made(3);
		const q2 = made(2);
		setCachedExport(Q3, q3);
		setCachedExport(Q2, q2);
		expect(getCachedExport({ ...Q3 })).toBe(q3);
		expect(getCachedExport(Q2)).toBe(q2);

		clearCachedExport(Q3);
		expect(getCachedExport(Q3)).toBeNull();
		expect(getCachedExport(Q2)).toBe(q2);
		clearCachedExport(Q2);
	});

	it('replaces a period’s file when it is made again', () => {
		const first = made(3);
		const second = made(3);
		setCachedExport(Q3, first);
		setCachedExport(Q3, second);
		expect(getCachedExport(Q3)).toBe(second);
		clearCachedExport(Q3);
	});
});
