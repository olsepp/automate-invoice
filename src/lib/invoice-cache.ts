/**
 * Invoice lists by period, kept in memory for the browser session, so going back from an
 * invoice page or re-selecting a quarter shows the list instantly.
 */
import type { InvoiceListItem } from '#lib/invoice.ts';
import { periodKey, type Period } from '#lib/period.ts';

interface Entry {
	invoices: InvoiceListItem[];
	fetchedAt: number;
}

/** After this long a cached list is still shown at once, but reloaded in the background. */
const FRESH_MS = 5 * 60_000;

const cache = new Map<string, Entry>();

export function getCachedInvoices(
	period: Period,
	now = Date.now()
): { invoices: InvoiceListItem[]; fresh: boolean } | null {
	const entry = cache.get(periodKey(period));
	return entry ? { invoices: entry.invoices, fresh: now - entry.fetchedAt < FRESH_MS } : null;
}

export function setCachedInvoices(period: Period, invoices: InvoiceListItem[], now = Date.now()) {
	cache.set(periodKey(period), { invoices, fetchedAt: now });
}

/** Forgets a period's list, so it is loaded from Merit again ("Refresh", after an export). */
export function clearCachedInvoices(period: Period) {
	cache.delete(periodKey(period));
}
