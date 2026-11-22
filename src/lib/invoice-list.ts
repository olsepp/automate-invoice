/** Searching, sorting and summing the invoice list. Pure, so it can be unit-tested. */
import type { InvoiceListItem } from '#lib/invoice.ts';
import { listWarnings } from '#lib/emta.ts';

// ---------------------------------------------------------------------------------------------
// Search

/** Lower case without diacritics, so "oue" finds "Õue" and "sae" finds "Säe". */
export function normalizeSearch(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.trim();
}

/** Invoices whose number or customer name contains the query. An empty query matches all. */
export function filterInvoices(invoices: InvoiceListItem[], query: string): InvoiceListItem[] {
	const needle = normalizeSearch(query);
	if (!needle) return invoices;
	return invoices.filter(
		(invoice) =>
			normalizeSearch(invoice.InvoiceNo ?? '').includes(needle) ||
			normalizeSearch(invoice.CustomerName ?? '').includes(needle)
	);
}

// ---------------------------------------------------------------------------------------------
// Sort

export type SortKey = 'no' | 'date' | 'customer' | 'total';
export type SortDirection = 'asc' | 'desc';
export interface Sort {
	key: SortKey;
	direction: SortDirection;
}

/** The export's order: by date, then invoice number. */
export const DEFAULT_SORT: Sort = { key: 'date', direction: 'asc' };

const numeric = new Intl.Collator(undefined, { numeric: true });
const names = new Intl.Collator('et', { sensitivity: 'base' });

const byDate = (a: InvoiceListItem, b: InvoiceListItem) =>
	(a.DocumentDate ?? '').localeCompare(b.DocumentDate ?? '');
const byNo = (a: InvoiceListItem, b: InvoiceListItem) =>
	numeric.compare(a.InvoiceNo ?? '', b.InvoiceNo ?? '');

const compare: Record<SortKey, (a: InvoiceListItem, b: InvoiceListItem) => number> = {
	no: byNo,
	date: byDate,
	customer: (a, b) => names.compare(a.CustomerName ?? '', b.CustomerName ?? ''),
	total: (a, b) => a.TotalSum - b.TotalSum
};

/** A sorted copy. Ties are broken by date, then number, in ascending order. */
export function sortInvoices(invoices: InvoiceListItem[], { key, direction }: Sort) {
	const sign = direction === 'asc' ? 1 : -1;
	return invoices.toSorted((a, b) => sign * compare[key](a, b) || byDate(a, b) || byNo(a, b));
}

/** Clicking a header: the same column flips the direction, a new one starts ascending. */
export function toggleSort(sort: Sort, key: SortKey): Sort {
	if (sort.key !== key) return { key, direction: 'asc' };
	return { key, direction: sort.direction === 'asc' ? 'desc' : 'asc' };
}

// ---------------------------------------------------------------------------------------------
// Status

export type InvoiceStatus = 'paid' | 'unpaid' | 'overdue';

/** Overdue means unpaid with a due date before `today` (YYYY-MM-DD). */
export function invoiceStatus(
	invoice: Pick<InvoiceListItem, 'Paid' | 'DueDate'>,
	today: string
): InvoiceStatus {
	if (invoice.Paid) return 'paid';
	const due = invoice.DueDate?.slice(0, 10);
	return due && due < today ? 'overdue' : 'unpaid';
}

// ---------------------------------------------------------------------------------------------
// Summary

export interface InvoiceSummary {
	count: number;
	/** EUR invoices only. */
	net: number;
	vat: number;
	total: number;
	unpaid: number;
	/** Invoices in another currency, left out of the sums. */
	otherCurrency: number;
	/** Invoices with list warnings, i.e. that may be skipped in the export. */
	flagged: number;
}

/** Sums are done in cents, so 0.1 + 0.2 adds up to 0.30. */
export function summarizeInvoices(invoices: InvoiceListItem[]): InvoiceSummary {
	const cents = (n: number) => Math.round(n * 100);
	let net = 0;
	let vat = 0;
	let total = 0;
	let unpaid = 0;
	let otherCurrency = 0;
	let flagged = 0;
	for (const invoice of invoices) {
		if (!invoice.Paid) unpaid++;
		if (listWarnings(invoice).length) flagged++;
		if (invoice.CurrencyCode !== 'EUR') {
			otherCurrency++;
			continue;
		}
		net += cents(invoice.TotalAmount);
		vat += cents(invoice.TaxAmount);
		total += cents(invoice.TotalSum);
	}
	return {
		count: invoices.length,
		net: net / 100,
		vat: vat / 100,
		total: total / 100,
		unpaid,
		otherCurrency,
		flagged
	};
}
