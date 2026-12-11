/**
 * EMTA forest transactions notice (metsatehingute teatis) XML export.
 *
 * Only forest material sales (section MMM) are exported. The other sections (MMO, ROM, ROO)
 * are required by the schema and always written empty.
 * Schema: resources/emta/metsainfo_xml_andmetabeli_kirjeldus.xml
 */
import { formatDate } from '#lib/format.ts';
import { FOREST_MATERIAL_ITEM, type InvoiceDetails, type InvoiceListItem } from '#lib/invoice.ts';

// ---------------------------------------------------------------------------------------------
// Quarters

export interface Quarter {
	year: number;
	/** 1–4 */
	quarter: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The calendar quarter of a YYYY-MM-DD date. */
export function quarterOf(date: string): Quarter {
	const [year, month] = date.split('-').map(Number);
	return { year, quarter: Math.ceil(month / 3) };
}

/** First and last day (YYYY-MM-DD, inclusive) of a quarter. */
export function quarterRange({ year, quarter }: Quarter): { from: string; to: string } {
	const firstMonth = (quarter - 1) * 3 + 1;
	const lastMonth = firstMonth + 2;
	const lastDay = new Date(Date.UTC(year, lastMonth, 0)).getUTCDate();
	return {
		from: `${year}-${pad(firstMonth)}-01`,
		to: `${year}-${pad(lastMonth)}-${pad(lastDay)}`
	};
}

/**
 * The quarter an inclusive YYYY-MM-DD range lies in, or null if it spans more than one.
 * `full` tells whether the range covers the whole quarter.
 */
export function quarterOfRange(from: string, to: string): (Quarter & { full: boolean }) | null {
	const start = quarterOf(from);
	const end = quarterOf(to);
	if (from > to || start.year !== end.year || start.quarter !== end.quarter) return null;
	const range = quarterRange(start);
	return { ...start, full: from === range.from && to === range.to };
}

// ---------------------------------------------------------------------------------------------
// Exact decimals. Merit sends amounts as JSON numbers; sums are done in fixed point so that
// e.g. 13.6 + 5.8 is exactly 19.4 before rounding.

const SCALE = 6;
const ONE = 10n ** BigInt(SCALE);

/** Converts a number to fixed point (millionths). Merit values have far fewer decimals. */
export function toDecimal(value: number): bigint {
	if (!Number.isFinite(value)) throw new Error(`Pole lõplik arv: ${value}`);
	return BigInt(value.toFixed(SCALE).replace('.', ''));
}

/** Rounds a fixed-point value to a whole number, halves away from zero (2.5 → 3). */
export function roundHalfUp(value: bigint): bigint {
	const half = ONE / 2n;
	return value >= 0n ? (value + half) / ONE : -((-value + half) / ONE);
}

/** Formats a fixed-point value without trailing zeros, e.g. 19.4 or 1201. */
export function formatDecimal(value: bigint): string {
	const sign = value < 0n ? '-' : '';
	const abs = value < 0n ? -value : value;
	const fraction = (abs % ONE).toString().padStart(SCALE, '0').replace(/0+$/, '');
	return `${sign}${abs / ONE}${fraction ? `.${fraction}` : ''}`;
}

// ---------------------------------------------------------------------------------------------
// Invoice → MMMTehing

/** One MMMTehing (forest material sale). The numbers are whole, as the schema requires. */
export interface MmmTransaction {
	buyerCode: string;
	buyerName: string;
	/** ISO 3166-1 alpha-2 */
	buyerCountry: string;
	/** YYYY-MM-DD */
	date: string;
	documentNo: string;
	/** tm */
	quantity: number;
	/** EUR including VAT */
	total: number;
	/** EUR */
	vat: number;
}

/** Merit's exact sums before rounding, as decimal strings. */
export interface ExactAmounts {
	quantity: string;
	total: string;
	vat: string;
}

export interface ExportRow extends MmmTransaction {
	invoiceId: string;
	exact: ExactAmounts;
}

export interface SkippedInvoice {
	invoiceId: string;
	invoiceNo: string;
	customerName: string;
	reason: string;
}

/** For now every buyer is Estonian. */
const BUYER_COUNTRY = 'EE';

/** The schema allows at most 8 digits for kogus, kogu_maksumus and kaibemaks. */
const MAX_WHOLE = 99_999_999n;

interface Sums {
	quantity: bigint;
	total: bigint;
	vat: bigint;
}

type Mapped = { row: ExportRow; sums: Sums } | { skipped: SkippedInvoice };

// Skip reasons that the invoice list can already tell from list fields. The export and the list
// share the wording, so the early hints and the export result never disagree.
const currencyReason = (code: string) => `Valuuta on ${code}; eksportida saab ainult EUR-arveid.`;
const NO_REGISTRY_CODE = 'Kliendil puudub registrikood.';
const registryCode = (regNo: string | null) => (regNo ?? '').replace(/\s+/g, '');

/**
 * Likely export problems of a list invoice, as skip reasons. These are early hints from the list
 * fields only; the export, which also checks the lines, stays the authority.
 */
export function listWarnings(
	item: Pick<InvoiceListItem, 'CurrencyCode' | 'CustomerRegNo'>
): string[] {
	const warnings: string[] = [];
	if (item.CurrencyCode !== 'EUR') warnings.push(currencyReason(item.CurrencyCode));
	if (!registryCode(item.CustomerRegNo)) warnings.push(NO_REGISTRY_CODE);
	return warnings;
}

function mapInvoice(invoice: InvoiceDetails, quarter: Quarter, itemCode: string): Mapped {
	const header = invoice.Header;
	const skip = (reason: string): Mapped => ({
		skipped: {
			invoiceId: header.SIHId,
			invoiceNo: header.InvoiceNo,
			customerName: header.CustomerName,
			reason
		}
	});

	if (header.CurrencyCode !== 'EUR') return skip(currencyReason(header.CurrencyCode));

	const lines = (invoice.Lines ?? []).filter((line) => line.ArticleCode === itemCode);
	if (lines.length === 0) return skip(`Puudub ${itemCode} rida.`);
	const otherUnit = lines.find((line) => line.UOMName?.trim().toLowerCase() !== 'tm');
	if (otherUnit) {
		return skip(`Rea ${itemCode} ühik on "${otherUnit.UOMName ?? ''}", mitte tm.`);
	}

	const sums: Sums = { quantity: 0n, total: 0n, vat: 0n };
	for (const line of lines) {
		sums.quantity += toDecimal(line.Quantity);
		sums.total += toDecimal(line.AmountInclVat);
		sums.vat += toDecimal(line.VatAmount);
	}
	if (sums.quantity < 0n || sums.total < 0n || sums.vat < 0n) {
		return skip('Negatiivne kogus või summa (kreeditarve?). Kreeditarveid ei ekspordita.');
	}

	const buyerCode = registryCode(header.CustomerRegNo);
	if (!buyerCode) return skip(NO_REGISTRY_CODE);
	if (buyerCode.length > 50) return skip('Kliendi registrikood on pikem kui 50 märki.');

	const buyerName = header.CustomerName?.trim() ?? '';
	if (!buyerName) return skip('Kliendil puudub nimi.');
	if (buyerName.length > 200) return skip('Kliendi nimi on pikem kui 200 märki.');

	const documentNo = header.InvoiceNo?.trim() ?? '';
	if (!documentNo) return skip('Arvel puudub number.');
	if (documentNo.length > 50) return skip('Arve number on pikem kui 50 märki.');

	const date = header.DocumentDate?.slice(0, 10) ?? '';
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
		return skip(`Vigane arve kuupäev "${header.DocumentDate}".`);
	const dateQuarter = quarterOf(date);
	if (dateQuarter.year !== quarter.year || dateQuarter.quarter !== quarter.quarter) {
		return skip(
			`Arve kuupäev ${formatDate(date)} jääb väljapoole perioodi ${quarter.year} Q${quarter.quarter}.`
		);
	}

	const quantity = roundHalfUp(sums.quantity);
	const total = roundHalfUp(sums.total);
	const vat = roundHalfUp(sums.vat);
	if (quantity > MAX_WHOLE || total > MAX_WHOLE || vat > MAX_WHOLE) {
		return skip('Kogus või summa on pikem kui 8 numbrit.');
	}

	return {
		sums,
		row: {
			invoiceId: header.SIHId,
			buyerCode,
			buyerName,
			buyerCountry: BUYER_COUNTRY,
			date,
			documentNo,
			quantity: Number(quantity),
			total: Number(total),
			vat: Number(vat),
			exact: {
				quantity: formatDecimal(sums.quantity),
				total: formatDecimal(sums.total),
				vat: formatDecimal(sums.vat)
			}
		}
	};
}

/**
 * Why the export would skip this invoice, or null if it would be exported. Without `quarter`,
 * the quarter of the invoice date is used, so only problems with the invoice itself show up.
 * `itemCode` is the item whose lines are exported.
 */
export function checkInvoice(
	details: InvoiceDetails,
	quarter?: Quarter,
	itemCode = FOREST_MATERIAL_ITEM
): string | null {
	// An unparseable date gives a meaningless quarter, but mapInvoice rejects the date first.
	const result = mapInvoice(
		details,
		quarter ?? quarterOf(details.Header.DocumentDate ?? ''),
		itemCode
	);
	return 'skipped' in result ? result.skipped.reason : null;
}

// ---------------------------------------------------------------------------------------------
// XML

/** Characters not allowed in XML 1.0, which would make the file unparseable. */
// eslint-disable-next-line no-control-regex
const INVALID_XML_CHARS = /[^\x09\x0A\x0D\x20-퟿-�\u{10000}-\u{10FFFF}]/gu;

export function escapeXml(text: string): string {
	return text
		.replace(INVALID_XML_CHARS, '')
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

export interface Declaration extends Quarter {
	/** Our own registry code (Deklarandi_kood). */
	declarantCode: string;
	mmm: MmmTransaction[];
}

/**
 * Serializes the notice. Elements are written in the schema's xs:sequence order. The optional
 * Kommentaar, Ostja_synnikuupaev and Ostja_eesnimi are never written.
 */
export function serializeDeclaration(declaration: Declaration): string {
	const out: string[] = [];
	const element = (depth: number, name: string, value: string | number) =>
		out.push(`${'  '.repeat(depth)}<${name}>${escapeXml(String(value))}</${name}>`);

	out.push('<?xml version="1.0" encoding="UTF-8"?>', '<Deklaratsioon>');
	element(1, 'Aasta', declaration.year);
	element(1, 'Kvartal', declaration.quarter);
	element(1, 'Deklarandi_kood', declaration.declarantCode);

	if (declaration.mmm.length === 0) {
		out.push('  <MMM/>');
	} else {
		out.push('  <MMM>');
		for (const t of declaration.mmm) {
			out.push('    <MMMTehing>');
			element(3, 'Ostja_kood', t.buyerCode);
			element(3, 'Ostja_nimi', t.buyerName);
			element(3, 'Ostja_rikk', t.buyerCountry); // sic: the schema spells it "rikk"
			element(3, 'tehingu_kuupaev', t.date);
			element(3, 'tehingu_dokumendi_nr', t.documentNo);
			element(3, 'kogus', t.quantity);
			element(3, 'kogu_maksumus', t.total);
			element(3, 'kaibemaks', t.vat);
			out.push('    </MMMTehing>');
		}
		out.push('  </MMM>');
	}

	// Purchases and cutting rights are not exported yet, but the schema requires the containers.
	out.push('  <MMO/>', '  <ROM/>', '  <ROO/>', '</Deklaratsioon>');
	return out.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------
// Export

export interface EmtaExport extends Quarter {
	filename: string;
	xml: string;
	rows: ExportRow[];
	skipped: SkippedInvoice[];
	totals: {
		/** Sums of the rounded values, i.e. what the file contains. */
		rounded: { quantity: number; total: number; vat: number };
		/** Sums of Merit's exact values. */
		exact: ExactAmounts;
	};
}

/**
 * Builds the MMM notice for one quarter from invoice details, from the lines of `itemCode`.
 */
export function buildExport(
	invoices: InvoiceDetails[],
	quarter: Quarter,
	declarantCode: string,
	itemCode = FOREST_MATERIAL_ITEM
): EmtaExport {
	const code = declarantCode.replace(/\s+/g, '');
	if (!code) throw new Error('Deklarandi kood puudub.');

	const mapped = invoices.map((invoice) => mapInvoice(invoice, quarter, itemCode));
	const exported = mapped
		.filter((m) => 'row' in m)
		.sort(
			(a, b) =>
				a.row.date.localeCompare(b.row.date) ||
				a.row.documentNo.localeCompare(b.row.documentNo, undefined, { numeric: true })
		);
	const rows = exported.map((m) => m.row);
	const skipped = mapped.filter((m) => 'skipped' in m).map((m) => m.skipped);

	const exact = exported.reduce(
		(sum, { sums }) => ({
			quantity: sum.quantity + sums.quantity,
			total: sum.total + sums.total,
			vat: sum.vat + sums.vat
		}),
		{ quantity: 0n, total: 0n, vat: 0n }
	);

	return {
		year: quarter.year,
		quarter: quarter.quarter,
		filename: `metsatehingud_${code.replace(/[^\w-]/g, '')}_${quarter.year}_Q${quarter.quarter}.xml`,
		xml: serializeDeclaration({ ...quarter, declarantCode: code, mmm: rows }),
		rows,
		skipped,
		totals: {
			rounded: {
				quantity: rows.reduce((sum, r) => sum + r.quantity, 0),
				total: rows.reduce((sum, r) => sum + r.total, 0),
				vat: rows.reduce((sum, r) => sum + r.vat, 0)
			},
			exact: {
				quantity: formatDecimal(exact.quantity),
				total: formatDecimal(exact.total),
				vat: formatDecimal(exact.vat)
			}
		}
	};
}
