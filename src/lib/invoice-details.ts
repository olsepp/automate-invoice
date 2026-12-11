/**
 * Reading a getinvoice (v2) response for the details page. Merit's fields are loosely typed and
 * may be missing, so every value is checked: anything missing or of an unexpected type becomes
 * null, which the page shows as "—". Everything Merit sends still appears in the raw view.
 *
 * Field names follow "Get sales invoice details" in Merit's API documentation (api.merit.ee).
 */
import { FOREST_MATERIAL_ITEM, type InvoiceDetails } from '#lib/invoice.ts';

/** A finite number, also from a numeric string; otherwise null. */
export function toNumber(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value === 'string' && value.trim() !== '') {
		const number = Number(value);
		return Number.isFinite(number) ? number : null;
	}
	return null;
}

/** Trimmed, non-empty text; numbers become text. Otherwise null. */
export function toText(value: unknown): string | null {
	if (typeof value === 'string') return value.trim() || null;
	if (typeof value === 'number' && Number.isFinite(value)) return String(value);
	return null;
}

/** A string starting with a YYYY-MM-DD date, such as Merit's `2026-07-03T00:00:00`. */
export function toDate(value: unknown): string | null {
	return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value : null;
}

export interface DetailsHeader {
	number: string | null;
	customer: string | null;
	regNo: string | null;
	date: string | null;
	dueDate: string | null;
	/** Null when Merit sends no Paid flag, so no status can be shown. */
	paid: boolean | null;
	currency: string | null;
	net: number | null;
	vat: number | null;
	total: number | null;
}

export function readHeader(header: InvoiceDetails['Header'] | null | undefined): DetailsHeader {
	const h: Record<string, unknown> = header ?? {};
	return {
		number: toText(h.InvoiceNo),
		customer: toText(h.CustomerName),
		regNo: toText(h.CustomerRegNo),
		date: toDate(h.DocumentDate),
		dueDate: toDate(h.DueDate),
		paid: typeof h.Paid === 'boolean' ? h.Paid : null,
		currency: toText(h.CurrencyCode),
		net: toNumber(h.TotalAmount),
		vat: toNumber(h.TaxAmount),
		total: toNumber(h.TotalSum)
	};
}

export interface DetailsLine {
	code: string | null;
	description: string | null;
	quantity: number | null;
	unit: string | null;
	price: number | null;
	vatPct: number | null;
	vat: number | null;
	/** Including VAT. */
	total: number | null;
	/** A line of the selected item (metsamat by default), i.e. one the export uses. */
	forest: boolean;
}

const records = (rows: unknown): Record<string, unknown>[] =>
	Array.isArray(rows)
		? rows.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
		: [];

export function readLines(lines: unknown, itemCode = FOREST_MATERIAL_ITEM): DetailsLine[] {
	return records(lines).map((line) => ({
		code: toText(line.ArticleCode),
		description: toText(line.Description),
		quantity: toNumber(line.Quantity),
		unit: toText(line.UOMName),
		price: toNumber(line.Price),
		vatPct: toNumber(line.TaxPct),
		vat: toNumber(line.VatAmount),
		total: toNumber(line.AmountInclVat),
		// The same test as the export, so the highlight matches what gets exported.
		forest: line.ArticleCode === itemCode
	}));
}

export interface DetailsPayment {
	date: string | null;
	amount: number | null;
	method: string | null;
}

export function readPayments(payments: unknown): DetailsPayment[] {
	return records(payments).map((payment) => ({
		date: toDate(payment.PaymDate),
		amount: toNumber(payment.Amount),
		method: toText(payment.PaymentMethod)
	}));
}
