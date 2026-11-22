import { describe, expect, it } from 'vitest';
import type { InvoiceDetails } from './invoice.ts';
import {
	readHeader,
	readLines,
	readPayments,
	toDate,
	toNumber,
	toText
} from './invoice-details.ts';

describe('value readers', () => {
	it('reads numbers, also from numeric strings', () => {
		expect(toNumber(12.5)).toBe(12.5);
		expect(toNumber('12.5')).toBe(12.5);
		expect(toNumber(0)).toBe(0);
		expect(toNumber('')).toBeNull();
		expect(toNumber('abc')).toBeNull();
		expect(toNumber(NaN)).toBeNull();
		expect(toNumber(null)).toBeNull();
		expect(toNumber(undefined)).toBeNull();
	});

	it('reads text, trimmed, with blanks as null', () => {
		expect(toText(' Metsamees AS ')).toBe('Metsamees AS');
		expect(toText('  ')).toBeNull();
		expect(toText(87654321)).toBe('87654321');
		expect(toText(null)).toBeNull();
		expect(toText({})).toBeNull();
	});

	it('reads dates that start with YYYY-MM-DD', () => {
		expect(toDate('2026-07-03T00:00:00')).toBe('2026-07-03T00:00:00');
		expect(toDate('2026-07-03')).toBe('2026-07-03');
		expect(toDate('3.07.2026')).toBeNull();
		expect(toDate(null)).toBeNull();
	});
});

describe('readHeader', () => {
	it('reads the curated header fields', () => {
		const header = {
			SIHId: '00000000-0000-4000-8000-000000001002',
			InvoiceNo: '1002',
			DocumentDate: '2026-07-05T00:00:00',
			DueDate: '2026-08-04T00:00:00',
			CustomerName: 'Metsamees AS',
			CustomerRegNo: null,
			CurrencyCode: 'EUR',
			Paid: false,
			TotalAmount: 1800,
			TaxAmount: 396,
			TotalSum: 2196
		} satisfies InvoiceDetails['Header'];
		expect(readHeader(header)).toEqual({
			number: '1002',
			customer: 'Metsamees AS',
			regNo: null,
			date: '2026-07-05T00:00:00',
			dueDate: '2026-08-04T00:00:00',
			paid: false,
			currency: 'EUR',
			net: 1800,
			vat: 396,
			total: 2196
		});
	});

	it('gives nulls for missing or oddly typed fields', () => {
		const header = readHeader({ Paid: 'yes', TotalSum: 'n/a' } as never);
		expect(header.paid).toBeNull();
		expect(header.total).toBeNull();
		expect(header.dueDate).toBeNull();
		expect(readHeader(null).number).toBeNull();
	});
});

describe('readLines', () => {
	it('reads lines and marks metsamat lines', () => {
		const lines = readLines([
			{
				ArticleCode: 'metsamat',
				Description: 'Palkmets kuusk',
				Quantity: 30,
				UOMName: 'tm',
				Price: 60,
				TaxPct: 24,
				VatAmount: 432,
				AmountInclVat: 2232
			},
			{ ArticleCode: 'transport', Quantity: 1 }
		]);
		expect(lines[0]).toEqual({
			code: 'metsamat',
			description: 'Palkmets kuusk',
			quantity: 30,
			unit: 'tm',
			price: 60,
			vatPct: 24,
			vat: 432,
			total: 2232,
			forest: true
		});
		expect(lines[1]).toMatchObject({ code: 'transport', forest: false, price: null, unit: null });
	});

	it('copes with null and non-object rows', () => {
		expect(readLines(null)).toEqual([]);
		expect(readLines([null, 'x', 3])).toEqual([]);
	});
});

describe('readPayments', () => {
	it('reads payments', () => {
		expect(
			readPayments([{ PaymDate: '2026-07-10T00:00:00', Amount: 2232, PaymentMethod: 'Pank' }])
		).toEqual([{ date: '2026-07-10T00:00:00', amount: 2232, method: 'Pank' }]);
	});

	it('copes with null and missing fields', () => {
		expect(readPayments(null)).toEqual([]);
		expect(readPayments([{}])).toEqual([{ date: null, amount: null, method: null }]);
	});
});
