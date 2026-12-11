import { createHmac } from 'node:crypto';
import { API_ID, API_KEY } from '$app/env/private';
import type { InvoiceDetails, InvoiceListItem } from '#lib/invoice.ts';
import { readItems, type Item } from '#lib/item.ts';

const BASE_URL = 'https://aktiva.merit.ee/api';

/** Merit error bodies can be whole stack traces; keep error messages to a readable length. */
const MAX_ERROR_LENGTH = 500;

export class MeritError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message.length > MAX_ERROR_LENGTH ? `${message.slice(0, MAX_ERROR_LENGTH)}…` : message);
	}
}

/** Merit wants the current UTC time as yyyyMMddHHmmss. */
export function formatTimestamp(date: Date): string {
	return date.toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

/** base64(HMAC-SHA256(apiKey, apiId + timestamp + body)), see api.merit.ee authentication docs. */
export function sign(apiId: string, apiKey: string, timestamp: string, body: string): string {
	return createHmac('sha256', Buffer.from(apiKey, 'ascii'))
		.update(apiId + timestamp + body, 'utf8')
		.digest('base64');
}

async function meritRequest<T>(path: string, payload: unknown): Promise<T> {
	// The signature covers the exact body bytes, so serialize once and send that same string.
	const body = JSON.stringify(payload);
	const timestamp = formatTimestamp(new Date());
	const query = new URLSearchParams({
		apiId: API_ID,
		timestamp,
		signature: sign(API_ID, API_KEY, timestamp, body)
	});

	const response = await fetch(`${BASE_URL}${path}?${query}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body
	});
	const text = await response.text();

	if (!response.ok) {
		throw new MeritError(text || response.statusText, response.status);
	}

	// Merit sometimes answers 200 with a stack trace instead of JSON.
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new MeritError(`Merit tagastas vastuse, mis pole JSON: ${text.slice(0, 200)}`, 502);
	}
	// Older API output was a JSON string containing JSON.
	if (typeof data === 'string') data = JSON.parse(data);
	return data as T;
}

const MAX_PERIOD_MONTHS = 3;

function parseIsoDate(date: string): Date {
	const [y, m, d] = date.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/** Adds months, clamping to the end of the target month (Jan 31 + 1 month → Feb 28). */
function addMonths(date: Date, months: number): Date {
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth() + months;
	const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
	return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

function addDays(date: Date, days: number): Date {
	return new Date(date.getTime() + days * 86_400_000);
}

/**
 * Splits an inclusive YYYY-MM-DD range into consecutive inclusive ranges of at most
 * `months` months, e.g. 2026-01-01..2026-12-31 → four quarters.
 */
export function splitPeriod(
	from: string,
	to: string,
	months = MAX_PERIOD_MONTHS
): Array<[from: string, to: string]> {
	const end = parseIsoDate(to);
	const chunks: Array<[string, string]> = [];
	for (let start = parseIsoDate(from); start <= end;) {
		const chunkEnd = addDays(addMonths(start, months), -1);
		const last = chunkEnd < end ? chunkEnd : end;
		chunks.push([toIsoDate(start), toIsoDate(last)]);
		start = addDays(last, 1);
	}
	return chunks;
}

const meritDate = (isoDate: string) => isoDate.replaceAll('-', '');

/**
 * Lists sales invoices (by document date) that have at least one line with the given item
 * (ArticleCode), for an inclusive YYYY-MM-DD range.
 *
 * The invoice list endpoint can't filter by item, and the sales report can but returns wrong
 * VAT/total/registration fields when filtered. So per chunk we take the invoice IDs from the
 * filtered sales report and the invoice data from the invoice list.
 *
 * Merit rejects long periods ("max 3 kuud"), so longer ranges are fetched in 3-month chunks,
 * one after another.
 */
export async function getInvoicesWithItem(
	itemCode: string,
	from: string,
	to: string
): Promise<InvoiceListItem[]> {
	const invoices = new Map<string, InvoiceListItem>();
	for (const [chunkFrom, chunkTo] of splitPeriod(from, to)) {
		const report = await meritRequest<{ DocId: string }[]>('/v2/getsalesrep', {
			StartDate: meritDate(chunkFrom),
			EndDate: meritDate(chunkTo),
			ReportType: 1, // one row per invoice
			ItemFilter: [itemCode] // must be an array; a plain string makes Merit return 500
		});
		if (report.length === 0) continue;

		const ids = new Set(report.map((row) => row.DocId));
		const list = await meritRequest<InvoiceListItem[]>('/v2/getinvoices', {
			PeriodStart: meritDate(chunkFrom),
			PeriodEnd: meritDate(chunkTo),
			UnPaid: false,
			DateType: 0
		});
		for (const invoice of list) {
			if (ids.has(invoice.SIHId)) invoices.set(invoice.SIHId, invoice);
		}
	}
	return [...invoices.values()];
}

/** Gets one sales invoice with its lines and payments, by SIHId. */
export function getInvoice(id: string): Promise<InvoiceDetails> {
	return meritRequest<InvoiceDetails>('/v2/getinvoice', { Id: id, AddAttachment: false });
}

/** How many getinvoice requests run at once, to stay gentle with Merit's API limits. */
const DETAILS_CONCURRENCY = 4;

/** Gets several sales invoices with their lines, in the order of `ids`. */
export async function getInvoices(ids: string[]): Promise<InvoiceDetails[]> {
	const results = new Array<InvoiceDetails>(ids.length);
	let next = 0;
	const worker = async () => {
		while (next < ids.length) {
			const i = next++;
			results[i] = await getInvoice(ids[i]);
		}
	};
	await Promise.all(Array.from({ length: Math.min(DETAILS_CONCURRENCY, ids.length) }, worker));
	return results;
}

/**
 * Lists the items (artiklid) the company has defined in Merit ("Items list", v1 getitems).
 * Every filter (Id, Code, Description, …) is optional; sending none returns all items.
 */
export async function getItems(): Promise<Item[]> {
	return readItems(await meritRequest<unknown>('/v1/getitems', {}));
}
