import { describe, expect, it } from 'vitest';
import {
	addQuarters,
	defaultPeriod,
	exactQuarter,
	flowSearch,
	FLOW_STEPS,
	isIsoDate,
	isValidPeriod,
	lastCompletedQuarter,
	parsePeriod,
	parseStep,
	periodLabel,
	periodSearch,
	quartersOfYear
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
	it('reads a whole quarter', () => {
		expect(parsePeriod(url('?from=2026-04-01&to=2026-06-30'), TODAY)).toEqual({
			period: { from: '2026-04-01', to: '2026-06-30' },
			valid: true
		});
	});

	it('accepts the current quarter', () => {
		expect(parsePeriod(url('?from=2026-10-01&to=2026-12-31'), TODAY).valid).toBe(true);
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
		'?from=yesterday&to=today',
		// Valid dates, but not exactly one quarter
		'?from=2026-04-01&to=2026-05-15',
		'?from=2026-04-02&to=2026-06-30',
		'?from=2026-01-01&to=2026-06-30',
		'?from=2026-01-01&to=2026-12-31',
		'?from=2026-12-01&to=2027-01-31'
	])('falls back to the default for %s', (search) => {
		expect(parsePeriod(url(search), TODAY)).toEqual({
			period: { from: '2026-07-01', to: '2026-09-30' },
			valid: false
		});
	});
});

describe('periodSearch', () => {
	it('round-trips through parsePeriod', () => {
		const period = { from: '2026-04-01', to: '2026-06-30' };
		expect(periodSearch(period)).toBe('?from=2026-04-01&to=2026-06-30');
		expect(parsePeriod(url(periodSearch(period)), TODAY).period).toEqual(period);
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

describe('parseStep', () => {
	it.each(FLOW_STEPS)('reads step=%s', (step) => {
		expect(parseStep(url(`?step=${step}`))).toBe(step);
	});

	it.each(['', '?from=2026-07-01&to=2026-09-30', '?step=', '?step=Arved', '?step=export'])(
		'falls back to periood for %j',
		(search) => {
			expect(parseStep(url(search))).toBe('periood');
		}
	);
});

describe('flowSearch', () => {
	const period = { from: '2026-07-01', to: '2026-09-30' };

	it('leaves the step out for periood', () => {
		expect(flowSearch(period, 'periood')).toBe(periodSearch(period));
		expect(flowSearch(period, 'fail')).toBe('?from=2026-07-01&to=2026-09-30&step=fail');
	});

	it.each(FLOW_STEPS)('round-trips step=%s through parsePeriod and parseStep', (step) => {
		const parsed = url(flowSearch(period, step));
		expect(parsePeriod(parsed, TODAY)).toEqual({ period, valid: true });
		expect(parseStep(parsed)).toBe(step);
	});
});
