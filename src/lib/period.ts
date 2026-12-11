/**
 * The period the app works on: an inclusive range of YYYY-MM-DD dates, usually one calendar
 * quarter. The period lives in the URL (`/?from=2026-07-01&to=2026-09-30`).
 */
import { quarterOf, quarterOfRange, quarterRange, type Quarter } from '#lib/emta.ts';
import { formatDateRange } from '#lib/format.ts';
import { DEFAULT_ITEM } from '#lib/item.ts';

export interface Period {
	/** YYYY-MM-DD, inclusive */
	from: string;
	/** YYYY-MM-DD, inclusive */
	to: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Today (or `date`) in the local time zone, as YYYY-MM-DD. */
export function isoDate(date = new Date()): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whether `value` is a real calendar date in YYYY-MM-DD form (so 2026-02-30 is not). */
export function isIsoDate(value: string): boolean {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return false;
	const [, y, m, d] = match.map(Number);
	const date = new Date(Date.UTC(y, m - 1, d));
	return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Whether both ends are valid dates and `from` is not after `to`. */
export function isValidPeriod({ from, to }: Period): boolean {
	return isIsoDate(from) && isIsoDate(to) && from <= to;
}

/** The quarter `count` quarters after `quarter` (negative counts go back). */
export function addQuarters({ year, quarter }: Quarter, count: number): Quarter {
	const index = year * 4 + (quarter - 1) + count;
	return { year: Math.floor(index / 4), quarter: (index % 4) + 1 };
}

export function sameQuarter(a: Quarter, b: Quarter): boolean {
	return a.year === b.year && a.quarter === b.quarter;
}

/** The last quarter that has fully ended on `today` (YYYY-MM-DD). */
export function lastCompletedQuarter(today: string): Quarter {
	return addQuarters(quarterOf(today), -1);
}

/** The period shown when the URL has none: the last completed quarter. */
export function defaultPeriod(today: string): Period {
	return quarterRange(lastCompletedQuarter(today));
}

/**
 * The period in the URL's `from` and `to` params. Missing, invalid or reversed params give the
 * default period; `valid` is then false, and if the URL had any params the caller should
 * correct it (with `replaceState`).
 */
export function parsePeriod(
	url: { searchParams: Pick<URLSearchParams, 'get'> },
	today: string
): { period: Period; valid: boolean } {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	const period = { from, to };
	if (isValidPeriod(period)) return { period, valid: true };
	return { period: defaultPeriod(today), valid: false };
}

/**
 * The query string for a period and item: `?from=2026-07-01&to=2026-09-30`, plus `&item=…`
 * when the item is not the default one.
 */
export function periodSearch({ from, to }: Period, item = DEFAULT_ITEM): `?${string}` {
	const params = new URLSearchParams({ from, to });
	if (item !== DEFAULT_ITEM) params.set('item', item);
	return `?${params}`;
}

/** A string that identifies a period, e.g. for caching: `2026-07-01|2026-09-30`. */
export function periodKey({ from, to }: Period): string {
	return `${from}|${to}`;
}

export function samePeriod(a: Period, b: Period): boolean {
	return a.from === b.from && a.to === b.to;
}

/** The quarter a period covers exactly, or null if it is not a whole quarter. */
export function exactQuarter({ from, to }: Period): Quarter | null {
	const quarter = quarterOfRange(from, to);
	return quarter?.full ? { year: quarter.year, quarter: quarter.quarter } : null;
}

/** `2026 Q3` */
export function quarterLabel({ year, quarter }: Quarter): string {
	return `${year} Q${quarter}`;
}

/** `2026 Q3` for a whole quarter, otherwise the dates: `3 Jul – 15 Aug 2026`. */
export function periodLabel(from: string, to: string): string {
	const quarter = exactQuarter({ from, to });
	return quarter ? quarterLabel(quarter) : formatDateRange(from, to);
}

/** Every quarter a period touches, in order. */
export function quartersTouched({ from, to }: Period): Quarter[] {
	if (from > to) return [];
	const last = quarterOf(to);
	let quarter = quarterOf(from);
	const quarters = [quarter];
	while (!sameQuarter(quarter, last)) {
		quarter = addQuarters(quarter, 1);
		quarters.push(quarter);
	}
	return quarters;
}

export type QuarterState = 'past' | 'current' | 'future';

export interface QuarterOption extends Quarter, Period {
	state: QuarterState;
}

/** Q1–Q4 of `year`, with whether each has ended, is in progress or is still to come. */
export function quartersOfYear(year: number, today: string): QuarterOption[] {
	const current = quarterOf(today);
	return [1, 2, 3, 4].map((quarter) => {
		const index = year * 4 + quarter;
		const currentIndex = current.year * 4 + current.quarter;
		const state: QuarterState =
			index < currentIndex ? 'past' : index === currentIndex ? 'current' : 'future';
		return { year, quarter, state, ...quarterRange({ year, quarter }) };
	});
}

/** Number of days in a period, both ends included. */
export function periodDays({ from, to }: Period): number {
	const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
	return Math.round((time(to) - time(from)) / 86_400_000) + 1;
}

/** Ranges longer than about a year take noticeably longer to load from Merit. */
export function isLongPeriod(period: Period): boolean {
	return periodDays(period) > 366;
}
