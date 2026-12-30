/**
 * The period the app works on: one calendar quarter, as an inclusive range of YYYY-MM-DD dates,
 * and the step of the main page's flow. Both live in the URL
 * (`/?from=2026-07-01&to=2026-09-30&step=arved`).
 */
import { quarterOf, quarterOfRange, quarterRange, type Quarter } from '#lib/emta.ts';
import { formatDateRange } from '#lib/format.ts';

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
 * The period in the URL's `from` and `to` params. Params that are missing, invalid or not exactly
 * one calendar quarter give the default period; `valid` is then false, and if the URL had any
 * params the caller should correct it (with `replaceState`).
 */
export function parsePeriod(
	url: { searchParams: Pick<URLSearchParams, 'get'> },
	today: string
): { period: Period; valid: boolean } {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	const period = { from, to };
	if (isValidPeriod(period) && exactQuarter(period)) return { period, valid: true };
	return { period: defaultPeriod(today), valid: false };
}

/** The query string for a period: `?from=2026-07-01&to=2026-09-30`. */
export function periodSearch({ from, to }: Period): `?${string}` {
	return `?${new URLSearchParams({ from, to })}`;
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

/** The steps of the main page, in order. */
export const FLOW_STEPS = ['periood', 'arved', 'fail'] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

function isFlowStep(value: string | null): value is FlowStep {
	return (FLOW_STEPS as readonly (string | null)[]).includes(value);
}

/** The `step` URL param; missing or unknown gives 'periood'. */
export function parseStep(url: { searchParams: Pick<URLSearchParams, 'get'> }): FlowStep {
	const step = url.searchParams.get('step');
	return isFlowStep(step) ? step : 'periood';
}

/** `?from=…&to=…&step=…`; the step param is left out for 'periood'. */
export function flowSearch({ from, to }: Period, step: FlowStep): `?${string}` {
	const params = new URLSearchParams({ from, to });
	if (step !== 'periood') params.set('step', step);
	return `?${params}`;
}
