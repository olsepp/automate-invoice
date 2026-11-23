import { describe, expect, it } from 'vitest';
import {
	formatDate,
	formatDateRange,
	formatDayMonth,
	formatDecimalString,
	formatMoney,
	formatNumber
} from './format.ts';

/** Intl uses no-break spaces; compare with plain ones. */
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatMoney', () => {
	it('formats euros with space thousands and comma decimals', () => {
		expect(plain(formatMoney(14640))).toBe('14 640,00 €');
		expect(plain(formatMoney(396))).toBe('396,00 €');
	});

	it('groups 4-digit amounts too', () => {
		expect(plain(formatMoney(1800))).toBe('1 800,00 €');
	});

	it('shows other currencies by code', () => {
		expect(plain(formatMoney(1200, 'SEK'))).toBe('1 200,00 SEK');
	});

	it('falls back to the code for unknown currencies', () => {
		expect(plain(formatMoney(1200, 'XX'))).toBe('1 200,00 XX');
	});
});

describe('formatNumber', () => {
	it('drops trailing zeros and groups thousands', () => {
		expect(plain(formatNumber(1201.4))).toBe('1 201,4');
		expect(plain(formatNumber(1201))).toBe('1 201');
	});

	it('limits decimals', () => {
		expect(formatNumber(1.23456, { maxDecimals: 3 })).toBe('1,235');
		expect(formatNumber(2.5, { maxDecimals: 0 })).toBe('3');
	});
});

describe('formatDecimalString', () => {
	it('keeps every decimal of an exact value', () => {
		expect(plain(formatDecimalString('1201.456789'))).toBe('1 201,456789');
		expect(plain(formatDecimalString('1201'))).toBe('1 201');
	});
});

describe('formatDate', () => {
	it('formats Merit and ISO dates', () => {
		expect(formatDate('2026-07-03T00:00:00')).toBe('03.07.2026');
		expect(formatDate('2026-07-03')).toBe('03.07.2026');
	});

	it('returns unparseable input unchanged', () => {
		expect(formatDate('')).toBe('');
		expect(formatDate('soon')).toBe('soon');
	});

	it('can leave out the year', () => {
		expect(formatDayMonth('2026-08-04T00:00:00')).toBe('04.08');
	});
});

describe('formatDateRange', () => {
	it('writes both dates in full', () => {
		expect(formatDateRange('2026-07-03', '2026-08-15')).toBe('03.07.2026 – 15.08.2026');
	});

	it('writes both years when they differ', () => {
		expect(formatDateRange('2025-12-01', '2026-01-31')).toBe('01.12.2025 – 31.01.2026');
	});

	it('writes a single day once', () => {
		expect(formatDateRange('2026-07-03', '2026-07-03')).toBe('03.07.2026');
	});
});
