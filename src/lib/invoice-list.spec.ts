import { describe, expect, it } from 'vitest';
import type { InvoiceListItem } from './invoice.ts';
import {
	DEFAULT_SORT,
	filterInvoices,
	invoiceStatus,
	normalizeSearch,
	sortInvoices,
	summarizeInvoices,
	toggleSort
} from './invoice-list.ts';

let nextId = 0;

function item(overrides: Partial<InvoiceListItem> = {}): InvoiceListItem {
	nextId++;
	return {
		SIHId: `id-${nextId}`,
		InvoiceNo: String(1000 + nextId),
		DocumentDate: '2026-07-03T00:00:00',
		DueDate: '2026-07-17T00:00:00',
		CustomerName: 'Puiduostja OÜ',
		CustomerRegNo: '87654321',
		VatRegNo: null,
		TotalAmount: 100,
		TaxAmount: 22,
		TotalSum: 122,
		CurrencyCode: 'EUR',
		Paid: true,
		...overrides
	};
}

const numbers = (list: InvoiceListItem[]) => list.map((i) => i.InvoiceNo);

describe('search', () => {
	it('ignores case and diacritics', () => {
		expect(normalizeSearch('  Õue Säe ')).toBe('oue sae');
	});

	it('matches number or customer name', () => {
		const list = [
			item({ InvoiceNo: '1001', CustomerName: 'Õuemaa OÜ' }),
			item({ InvoiceNo: '2002', CustomerName: 'Metsamees AS' })
		];
		expect(numbers(filterInvoices(list, 'oue'))).toEqual(['1001']);
		expect(numbers(filterInvoices(list, '200'))).toEqual(['2002']);
		expect(numbers(filterInvoices(list, 'METSA'))).toEqual(['2002']);
		expect(filterInvoices(list, '  ')).toBe(list);
		expect(filterInvoices(list, 'nothing')).toEqual([]);
	});
});

describe('sortInvoices', () => {
	const a = item({ InvoiceNo: '10', DocumentDate: '2026-07-05', CustomerName: 'Õie', TotalSum: 5 });
	const b = item({ InvoiceNo: '9', DocumentDate: '2026-07-05', CustomerName: 'Aru', TotalSum: 50 });
	const c = item({ InvoiceNo: '11', DocumentDate: '2026-07-01', CustomerName: 'Zoo', TotalSum: 7 });

	it('defaults to the export order: date, then number numerically', () => {
		expect(numbers(sortInvoices([a, b, c], DEFAULT_SORT))).toEqual(['11', '9', '10']);
	});

	it('sorts by number numerically', () => {
		expect(numbers(sortInvoices([a, b, c], { key: 'no', direction: 'asc' }))).toEqual([
			'9',
			'10',
			'11'
		]);
	});

	it('sorts by customer in Estonian order (Õ after Z)', () => {
		expect(numbers(sortInvoices([a, b, c], { key: 'customer', direction: 'asc' }))).toEqual([
			'9',
			'11',
			'10'
		]);
	});

	it('sorts by total, descending', () => {
		expect(numbers(sortInvoices([a, b, c], { key: 'total', direction: 'desc' }))).toEqual([
			'9',
			'11',
			'10'
		]);
	});

	it('does not change the input', () => {
		const list = [a, b, c];
		sortInvoices(list, { key: 'no', direction: 'desc' });
		expect(list).toEqual([a, b, c]);
	});
});

describe('toggleSort', () => {
	it('flips the same column and starts new ones ascending', () => {
		expect(toggleSort(DEFAULT_SORT, 'date')).toEqual({ key: 'date', direction: 'desc' });
		expect(toggleSort({ key: 'date', direction: 'desc' }, 'total')).toEqual({
			key: 'total',
			direction: 'asc'
		});
	});
});

describe('invoiceStatus', () => {
	const today = '2026-11-22';

	it('is paid, unpaid or overdue', () => {
		expect(invoiceStatus({ Paid: true, DueDate: '2026-01-01T00:00:00' }, today)).toBe('paid');
		expect(invoiceStatus({ Paid: false, DueDate: '2026-11-22T00:00:00' }, today)).toBe('unpaid');
		expect(invoiceStatus({ Paid: false, DueDate: '2026-11-21T00:00:00' }, today)).toBe('overdue');
	});

	it('is unpaid without a due date', () => {
		expect(invoiceStatus({ Paid: false, DueDate: '' }, today)).toBe('unpaid');
	});
});

describe('summarizeInvoices', () => {
	it('sums EUR invoices exactly and counts the rest', () => {
		const summary = summarizeInvoices([
			item({ TotalAmount: 0.1, TaxAmount: 0.1, TotalSum: 0.2 }),
			item({ TotalAmount: 0.2, TaxAmount: 0.2, TotalSum: 0.4, Paid: false }),
			item({ TotalAmount: 1000, TaxAmount: 0, TotalSum: 1000, CurrencyCode: 'SEK' }),
			item({ CustomerRegNo: null, TotalAmount: 0, TaxAmount: 0, TotalSum: 0, Paid: false })
		]);
		expect(summary).toEqual({
			count: 4,
			net: 0.3,
			vat: 0.3,
			total: 0.6,
			unpaid: 2,
			otherCurrency: 1,
			flagged: 2
		});
	});

	it('is all zeros for an empty list', () => {
		expect(summarizeInvoices([])).toEqual({
			count: 0,
			net: 0,
			vat: 0,
			total: 0,
			unpaid: 0,
			otherCurrency: 0,
			flagged: 0
		});
	});
});
