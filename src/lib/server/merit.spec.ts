import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/env/private', () => ({ API_ID: '', API_KEY: '' }));

const { formatTimestamp, MeritError, sign, splitPeriod } = await import('./merit.ts');

describe('splitPeriod', () => {
	it('keeps a range of 3 months or less as one chunk', () => {
		expect(splitPeriod('2026-01-01', '2026-03-31')).toEqual([['2026-01-01', '2026-03-31']]);
		expect(splitPeriod('2026-11-20', '2026-11-20')).toEqual([['2026-11-20', '2026-11-20']]);
	});

	it('splits a year into consecutive 3-month chunks', () => {
		expect(splitPeriod('2026-01-01', '2026-12-31')).toEqual([
			['2026-01-01', '2026-03-31'],
			['2026-04-01', '2026-06-30'],
			['2026-07-01', '2026-09-30'],
			['2026-10-01', '2026-12-31']
		]);
	});

	it('handles a range that does not start on the first of the month', () => {
		expect(splitPeriod('2025-11-20', '2026-11-19')).toEqual([
			['2025-11-20', '2026-02-19'],
			['2026-02-20', '2026-05-19'],
			['2026-05-20', '2026-08-19'],
			['2026-08-20', '2026-11-19']
		]);
	});

	it('never exceeds 3 months when starting at the end of a month', () => {
		expect(splitPeriod('2025-11-30', '2026-06-30')).toEqual([
			['2025-11-30', '2026-02-27'],
			['2026-02-28', '2026-05-27'],
			['2026-05-28', '2026-06-30']
		]);
	});

	it('returns no chunks when from is after to', () => {
		expect(splitPeriod('2026-02-01', '2026-01-01')).toEqual([]);
	});
});

describe('sign', () => {
	it('matches the worked example in the Merit authentication docs', () => {
		// Sample credentials published in the Merit docs, not real ones.
		const apiId = '670fe52f-558a-4be8-ade0-526e01a106d0';
		const apiKey = 'AoCmZGUfWMMhLJ+Eb6oRF4pAEw9XJP9b/RL5c2Gqk2w=';
		const body = JSON.stringify({
			CustName: 'Kliendinimi',
			CustId: '3a274294-9c60-4a3d-93f0-1874253f073e',
			OverDueDays: 5,
			DebtDate: '20220501'
		});

		expect(sign(apiId, apiKey, '20240624205902', body)).toBe(
			'dt6dkfuj+OfX01YkvvAoN/fekAUGr6AvVlQhUUja9Qc='
		);
	});
});

describe('formatTimestamp', () => {
	it('formats as yyyyMMddHHmmss in UTC', () => {
		expect(formatTimestamp(new Date('2024-06-24T23:59:02+03:00'))).toBe('20240624205902');
	});
});

describe('MeritError', () => {
	it('keeps short messages', () => {
		expect(new MeritError('Bad request', 400).message).toBe('Bad request');
	});

	it('truncates long messages such as stack traces', () => {
		const message = new MeritError('x'.repeat(2000), 500).message;
		expect(message).toBe(`${'x'.repeat(500)}…`);
	});
});
