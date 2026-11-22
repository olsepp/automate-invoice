/**
 * Display formatting for numbers, money and dates. Use these everywhere instead of `toFixed`
 * or `slice(0, 10)`, so the whole app formats values the same way.
 */

/** Numbers and money: space thousands separator and comma decimals, as Estonian users expect. */
export const NUMBER_LOCALE = 'et-EE';
/** Dates: English month names, to match the English UI. */
export const DATE_LOCALE = 'en-GB';

// Estonian CLDR data leaves 4-digit numbers ungrouped (1800,00); group them like the rest.
const GROUPING = { useGrouping: 'always' } as const;

const moneyFormats = new Map<string, Intl.NumberFormat>();

/** `14 640,00 €`, or `1 200,00 SEK` for other currencies. */
export function formatMoney(amount: number, currency = 'EUR'): string {
	let format = moneyFormats.get(currency);
	if (!format) {
		try {
			format = new Intl.NumberFormat(NUMBER_LOCALE, { style: 'currency', currency, ...GROUPING });
		} catch {
			// Not an ISO 4217 code; show the amount with the code as given.
			return `${formatNumber(amount, { minDecimals: 2, maxDecimals: 2 })} ${currency}`;
		}
		moneyFormats.set(currency, format);
	}
	return format.format(amount);
}

/** `1 201,4`. Shows up to `maxDecimals` decimals (default 2), without trailing zeros. */
export function formatNumber(
	value: number,
	{ minDecimals = 0, maxDecimals = 2 }: { minDecimals?: number; maxDecimals?: number } = {}
): string {
	return new Intl.NumberFormat(NUMBER_LOCALE, {
		minimumFractionDigits: minDecimals,
		maximumFractionDigits: maxDecimals,
		...GROUPING
	}).format(value);
}

/** Exact decimal strings from the export (e.g. "1201.4"), formatted like `formatNumber`. */
export function formatDecimalString(value: string): string {
	const decimals = value.split('.')[1]?.length ?? 0;
	return formatNumber(Number(value), { maxDecimals: decimals });
}

/** The YYYY-MM-DD part of a Merit or ISO date, as a UTC date (so no time zone can shift it). */
function parseDate(date: string): Date | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
	if (!match) return null;
	const [, y, m, d] = match.map(Number);
	return new Date(Date.UTC(y, m - 1, d));
}

const dayMonthYear = new Intl.DateTimeFormat(DATE_LOCALE, {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});
const dayMonth = new Intl.DateTimeFormat(DATE_LOCALE, {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});

/** `3 Jul 2026` for `2026-07-03` or `2026-07-03T00:00:00`. Unparseable input is returned as is. */
export function formatDate(date: string): string {
	const parsed = parseDate(date);
	return parsed ? dayMonthYear.format(parsed) : date;
}

/** `3 Jul 2026` without the year: `3 Jul`. */
export function formatDayMonth(date: string): string {
	const parsed = parseDate(date);
	return parsed ? dayMonth.format(parsed) : date;
}

/**
 * `1 Jul – 30 Sept 2026`; the year is written once when both dates share it, and a single day
 * is written once: `3 Jul 2026`.
 */
export function formatDateRange(from: string, to: string): string {
	if (from.slice(0, 10) === to.slice(0, 10)) return formatDate(from);
	const sameYear = from.slice(0, 4) === to.slice(0, 4);
	return `${sameYear ? formatDayMonth(from) : formatDate(from)} – ${formatDate(to)}`;
}
