import { describe, expect, it } from 'vitest';
import {
	addQuarters,
	defaultPeriod,
	exactQuarter,
	isIsoDate,
	isLongPeriod,
	isValidPeriod,
	lastCompletedQuarter,
	parsePeriod,
	periodDays,
	periodLabel,
	periodSearch,
	quartersOfYear,
	quartersTouched
} from './period.ts';

const TODAY = '2026-11-22';
const url = (search: string) => new URL(`http://localhost/${search}`);

describe('isIsoDate', () => {
	it('accepts real dates only', () => {
		expect(isIsoDate('2026-02-28')).toBe(true);
		expect(isIsoDate('2028-02-29')).toBe(true);
		expect(isIsoDate('2026-02-29')).toBe(false);
		expect(isIsoDate('2026-13-01')).toBe(false);
		expect(isIsoDate('2026-1-01')).toBe(false);
		expect(isIsoDate('')).toBe(false);
	});
});

describe('isValidPeriod', () => {
	it('needs from ≤ to', () => {
		expect(isValidPeriod({ from: '2026-07-01', to: '2026-07-01' })).toBe(true);
		expect(isValidPeriod({ from: '2026-07-02', to: '2026-07-01' })).toBe(false);
	});
});

describe('addQuarters', () => {
	it('crosses year boundaries both ways', () => {
		expect(addQuarters({ year: 2026, quarter: 1 }, -1)).toEqual({ year: 2025, quarter: 4 });
		expect(addQuarters({ year: 2025, quarter: 4 }, 1)).toEqual({ year: 2026, quarter: 1 });
		expect(addQuarters({ year: 2026, quarter: 3 }, -7)).toEqual({ year: 2024, quarter: 4 });
	});
});

describe('defaultPeriod', () => {
	it('is the last completed quarter', () => {
		expect(lastCompletedQuarter(TODAY)).toEqual({ year: 2026, quarter: 3 });
		expect(defaultPeriod(TODAY)).toEqual({ from: '2026-07-01', to: '2026-09-30' });
	});

	it('goes back a year in Q1', () => {
		expect(defaultPeriod('2027-01-05')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
	});

	it('treats the first day of a quarter as the new quarter', () => {
		expect(defaultPeriod('2026-10-01')).toEqual({ from: '2026-07-01', to: '2026-09-30' });
	});
});

describe('parsePeriod', () => {
	it('reads valid params', () => {
		expect(parsePeriod(url('?from=2026-04-01&to=2026-05-15'), TODAY)).toEqual({
			period: { from: '2026-04-01', to: '2026-05-15' },
			valid: true
		});
	});

	it('defaults without params', () => {
		expect(parsePeriod(url(''), TODAY)).toEqual({
			period: { from: '2026-07-01', to: '2026-09-30' },
			valid: false
		});
	});

	it.each([
		'?from=2026-04-01',
		'?from=2026-05-01&to=2026-04-01',
		'?from=2026-02-30&to=2026-03-31',
		'?from=yesterday&to=today'
	])('falls back to the default for %s', (search) => {
		expect(parsePeriod(url(search), TODAY)).toEqual({
			period: { from: '2026-07-01', to: '2026-09-30' },
			valid: false
		});
	});
});

describe('periodSearch', () => {
	it('round-trips through parsePeriod', () => {
		const period = { from: '2026-04-01', to: '2026-05-15' };
		expect(periodSearch(period)).toBe('?from=2026-04-01&to=2026-05-15');
		expect(parsePeriod(url(periodSearch(period)), TODAY).period).toEqual(period);
	});

	it('adds the item only when it is not the default', () => {
		const period = { from: '2026-04-01', to: '2026-06-30' };
		expect(periodSearch(period, 'metsamat')).toBe('?from=2026-04-01&to=2026-06-30');
		expect(periodSearch(period, 'palk ä')).toBe('?from=2026-04-01&to=2026-06-30&item=palk+%C3%A4');
	});
});

describe('exactQuarter and periodLabel', () => {
	it('names whole quarters', () => {
		expect(exactQuarter({ from: '2026-07-01', to: '2026-09-30' })).toEqual({
			year: 2026,
			quarter: 3
		});
		expect(periodLabel('2026-07-01', '2026-09-30')).toBe('2026 Q3');
	});

	it('uses dates for anything else', () => {
		expect(exactQuarter({ from: '2026-07-03', to: '2026-08-15' })).toBeNull();
		expect(periodLabel('2026-07-03', '2026-08-15')).toBe('03.07.2026 – 15.08.2026');
		expect(periodLabel('2026-01-01', '2026-06-30')).toBe('01.01.2026 – 30.06.2026');
	});
});

describe('quartersTouched', () => {
	it('lists each quarter of a range once', () => {
		expect(quartersTouched({ from: '2026-05-15', to: '2026-08-01' })).toEqual([
			{ year: 2026, quarter: 2 },
			{ year: 2026, quarter: 3 }
		]);
		expect(quartersTouched({ from: '2026-07-01', to: '2026-07-31' })).toEqual([
			{ year: 2026, quarter: 3 }
		]);
	});

	it('crosses years', () => {
		expect(quartersTouched({ from: '2025-12-01', to: '2027-01-01' })).toHaveLength(6);
	});

	it('is empty for a reversed range', () => {
		expect(quartersTouched({ from: '2026-08-01', to: '2026-07-01' })).toEqual([]);
	});
});

describe('quartersOfYear', () => {
	it('marks past, current and future quarters', () => {
		expect(quartersOfYear(2026, TODAY).map((q) => q.state)).toEqual([
			'past',
			'past',
			'past',
			'current'
		]);
		expect(quartersOfYear(2025, TODAY).every((q) => q.state === 'past')).toBe(true);
		expect(quartersOfYear(2027, TODAY).every((q) => q.state === 'future')).toBe(true);
	});

	it('includes the dates', () => {
		expect(quartersOfYear(2026, TODAY)[1]).toMatchObject({
			year: 2026,
			quarter: 2,
			from: '2026-04-01',
			to: '2026-06-30'
		});
	});
});

describe('periodDays and isLongPeriod', () => {
	it('counts both ends', () => {
		expect(periodDays({ from: '2026-07-01', to: '2026-07-01' })).toBe(1);
		expect(periodDays({ from: '2026-07-01', to: '2026-09-30' })).toBe(92);
	});

	it('flags ranges longer than about a year', () => {
		expect(isLongPeriod({ from: '2026-01-01', to: '2026-12-31' })).toBe(false);
		expect(isLongPeriod({ from: '2024-01-01', to: '2024-12-31' })).toBe(false);
		expect(isLongPeriod({ from: '2025-01-01', to: '2026-03-31' })).toBe(true);
	});
});
