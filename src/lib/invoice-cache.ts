/**
 * Invoice lists by period and item, kept in memory for the browser session, so going back from an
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

const cacheKey = (period: Period, item: string) => `${periodKey(period)}|${item}`;

export function getCachedInvoices(
	period: Period,
	item: string,
	now = Date.now()
): { invoices: InvoiceListItem[]; fresh: boolean } | null {
	const entry = cache.get(cacheKey(period, item));
	return entry ? { invoices: entry.invoices, fresh: now - entry.fetchedAt < FRESH_MS } : null;
}

export function setCachedInvoices(
	period: Period,
	item: string,
	invoices: InvoiceListItem[],
	now = Date.now()
) {
	cache.set(cacheKey(period, item), { invoices, fetchedAt: now });
}

/** Forgets a list, so it is loaded from Merit again ("Refresh", after an export). */
export function clearCachedInvoices(period: Period, item: string) {
	cache.delete(cacheKey(period, item));
}
