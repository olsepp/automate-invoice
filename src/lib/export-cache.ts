/**
 * Made e-MTA files by period, kept in memory for the browser session, so going back from an
 * invoice page to the file step shows the file without fetching every invoice again. Unlike the
 * invoice lists, a file never goes stale on its own: it stays until it is cleared (new quarter,
 * "Värskenda") or made again.
 */
import type { EmtaExport } from '#lib/emta.ts';
import { periodKey, type Period } from '#lib/period.ts';

const cache = new Map<string, EmtaExport>();

export function getCachedExport(period: Period): EmtaExport | null {
	return cache.get(periodKey(period)) ?? null;
}

export function setCachedExport(period: Period, result: EmtaExport): void {
	cache.set(periodKey(period), result);
}

/** Forgets a period's file, e.g. after its invoice list was reloaded. */
export function clearCachedExport(period: Period): void {
	cache.delete(periodKey(period));
}
