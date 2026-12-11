/**
 * The item (Merit ArticleCode) whose invoices the app lists and exports. It lives in the URL
 * next to the period (`?from=…&to=…&item=…`); without it, the forest material item is used.
 */
import { FOREST_MATERIAL_ITEM } from '#lib/invoice.ts';

/** An item the company has defined in Merit, as the item picker shows it. */
export interface Item {
	code: string;
	name: string;
	/** Unit of measure, e.g. tm. Null when Merit sends none. */
	unit: string | null;
}

export const DEFAULT_ITEM = FOREST_MATERIAL_ITEM;

/** Merit item codes are short; this only keeps junk out of requests. */
const MAX_ITEM_CODE_LENGTH = 100;

/** A usable item code: trimmed, non-empty and not absurdly long. Otherwise null. */
export function normalizeItemCode(value: string | null | undefined): string | null {
	const code = value?.trim() ?? '';
	return code && code.length <= MAX_ITEM_CODE_LENGTH ? code : null;
}

/** The item in the URL's `item` param, or the default when it is missing or invalid. */
export function parseItem(url: { searchParams: Pick<URLSearchParams, 'get'> }): string {
	return normalizeItemCode(url.searchParams.get('item')) ?? DEFAULT_ITEM;
}

const text = (value: unknown): string | null =>
	typeof value === 'string' ? value.trim() || null : null;

/**
 * Reads Merit's item list (getitems) into `Item`s: entries without a code are dropped, duplicate
 * codes are kept once, and the result is sorted by name. Merit's fields are checked one by one,
 * since the response is loosely typed.
 */
export function readItems(rows: unknown): Item[] {
	if (!Array.isArray(rows)) return [];
	const items = new Map<string, Item>();
	for (const row of rows) {
		if (!row || typeof row !== 'object') continue;
		const r = row as Record<string, unknown>;
		const code = text(r.Code);
		if (!code || items.has(code)) continue;
		items.set(code, {
			code,
			name: text(r.Name) ?? text(r.Description) ?? code,
			unit: text(r.UnitofMeasureName) ?? text(r.UOMName)
		});
	}
	const names = new Intl.Collator('et', { sensitivity: 'base', numeric: true });
	return [...items.values()].sort(
		(a, b) => names.compare(a.name, b.name) || names.compare(a.code, b.code)
	);
}
