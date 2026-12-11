import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateXML } from 'xmllint-wasm';
import {
	buildExport,
	checkInvoice,
	formatDecimal,
	listWarnings,
	quarterOf,
	quarterOfRange,
	quarterRange,
	roundHalfUp,
	toDecimal
} from './emta.ts';
import type { InvoiceDetails, InvoiceLine } from './invoice.ts';

const XSD = readFileSync(
	new URL('../../resources/emta/metsainfo_xml_andmetabeli_kirjeldus.xml', import.meta.url),
	'utf8'
);

async function validate(xml: string) {
	return validateXML({
		xml: { fileName: 'export.xml', contents: xml },
		schema: { fileName: 'schema.xsd', contents: XSD }
	});
}

async function expectSchemaValid(xml: string) {
	const result = await validate(xml);
	expect(result.errors).toEqual([]);
	expect(result.valid).toBe(true);
}

const Q1_2026 = { year: 2026, quarter: 1 };
const DECLARANT = '12345678';

let nextId = 0;

function line(overrides: Partial<InvoiceLine> = {}): InvoiceLine {
	return {
		ArticleCode: 'metsamat',
		Quantity: 1,
		UOMName: 'tm',
		AmountInclVat: 1.24,
		VatAmount: 0.24,
		...overrides
	};
}

function invoice(
	header: Partial<InvoiceDetails['Header']> = {},
	lines: InvoiceLine[] = [line()]
): InvoiceDetails {
	nextId++;
	return {
		Header: {
			SIHId: `00000000-0000-0000-0000-${String(nextId).padStart(12, '0')}`,
			InvoiceNo: String(26000 + nextId),
			DocumentDate: '2026-03-31T00:00:00',
			CustomerName: 'Puiduostja OÜ',
			CustomerRegNo: '87654321',
			CurrencyCode: 'EUR',
			...header
		},
		Lines: lines,
		Payments: null,
		Attachment: null
	};
}

/** Same shape and numbers as a real Merit invoice: two metsamat lines at 24% VAT. */
const twoLineInvoice = () =>
	invoice({ InvoiceNo: '26062' }, [
		line({ Quantity: 13.6, AmountInclVat: 1046.56, VatAmount: 202.56 }),
		line({ Quantity: 5.8, AmountInclVat: 442.68, VatAmount: 85.68 })
	]);

describe('quarters', () => {
	it('finds the quarter of a date', () => {
		expect(quarterOf('2026-01-01')).toEqual({ year: 2026, quarter: 1 });
		expect(quarterOf('2026-03-31')).toEqual({ year: 2026, quarter: 1 });
		expect(quarterOf('2026-04-01')).toEqual({ year: 2026, quarter: 2 });
		expect(quarterOf('2026-12-31')).toEqual({ year: 2026, quarter: 4 });
	});

	it('gives the first and last day of a quarter', () => {
		expect(quarterRange({ year: 2026, quarter: 1 })).toEqual({
			from: '2026-01-01',
			to: '2026-03-31'
		});
		expect(quarterRange({ year: 2026, quarter: 2 })).toEqual({
			from: '2026-04-01',
			to: '2026-06-30'
		});
		expect(quarterRange({ year: 2026, quarter: 4 })).toEqual({
			from: '2026-10-01',
			to: '2026-12-31'
		});
	});

	it('accepts a full or partial quarter and rejects ranges that span quarters', () => {
		expect(quarterOfRange('2026-01-01', '2026-03-31')).toEqual({ ...Q1_2026, full: true });
		expect(quarterOfRange('2026-02-01', '2026-02-28')).toEqual({ ...Q1_2026, full: false });
		expect(quarterOfRange('2026-03-01', '2026-04-30')).toBeNull();
		expect(quarterOfRange('2025-12-01', '2026-01-31')).toBeNull();
		expect(quarterOfRange('2026-03-31', '2026-03-01')).toBeNull();
	});
});

describe('decimals', () => {
	it('sums exactly, without float errors', () => {
		expect(formatDecimal(toDecimal(13.6) + toDecimal(5.8))).toBe('19.4');
		expect(formatDecimal(toDecimal(0.1) + toDecimal(0.2))).toBe('0.3');
		expect(formatDecimal(toDecimal(1201))).toBe('1201');
	});

	it('rounds half up to whole numbers', () => {
		const round = (n: number) => Number(roundHalfUp(toDecimal(n)));
		expect(round(19.4)).toBe(19);
		expect(round(1489.24)).toBe(1489);
		expect(round(0.49)).toBe(0);
		expect(round(0.5)).toBe(1);
		expect(round(2.5)).toBe(3);
		expect(round(288.5)).toBe(289);
	});
});

describe('buildExport', () => {
	it('sums the metsamat lines of an invoice into one rounded row', () => {
		const result = buildExport([twoLineInvoice()], Q1_2026, DECLARANT);

		expect(result.skipped).toEqual([]);
		expect(result.rows).toHaveLength(1);
		expect(result.rows[0]).toMatchObject({
			buyerCode: '87654321',
			buyerName: 'Puiduostja OÜ',
			buyerCountry: 'EE',
			date: '2026-03-31',
			documentNo: '26062',
			quantity: 19,
			total: 1489,
			vat: 288,
			exact: { quantity: '19.4', total: '1489.24', vat: '288.24' }
		});
		expect(result.filename).toBe('metsatehingud_12345678_2026_Q1.xml');
	});

	it('writes the elements in schema order', () => {
		const { xml } = buildExport([twoLineInvoice()], Q1_2026, DECLARANT);
		expect(xml).toBe(
			`<?xml version="1.0" encoding="UTF-8"?>
<Deklaratsioon>
  <Aasta>2026</Aasta>
  <Kvartal>1</Kvartal>
  <Deklarandi_kood>12345678</Deklarandi_kood>
  <MMM>
    <MMMTehing>
      <Ostja_kood>87654321</Ostja_kood>
      <Ostja_nimi>Puiduostja OÜ</Ostja_nimi>
      <Ostja_rikk>EE</Ostja_rikk>
      <tehingu_kuupaev>2026-03-31</tehingu_kuupaev>
      <tehingu_dokumendi_nr>26062</tehingu_dokumendi_nr>
      <kogus>19</kogus>
      <kogu_maksumus>1489</kogu_maksumus>
      <kaibemaks>288</kaibemaks>
    </MMMTehing>
  </MMM>
  <MMO/>
  <ROM/>
  <ROO/>
</Deklaratsioon>
`
		);
	});

	it('ignores lines for other items', () => {
		const result = buildExport(
			[
				invoice({}, [
					line({ Quantity: 10, AmountInclVat: 620, VatAmount: 120 }),
					line({ ArticleCode: 'transport', UOMName: 'tk', AmountInclVat: 124, VatAmount: 24 })
				])
			],
			Q1_2026,
			DECLARANT
		);
		expect(result.rows[0]).toMatchObject({ quantity: 10, total: 620, vat: 120 });
	});

	it('keeps zero VAT (reverse charge) as invoiced', () => {
		const result = buildExport(
			[invoice({}, [line({ Quantity: 50, AmountInclVat: 3000, VatAmount: 0 })])],
			Q1_2026,
			DECLARANT
		);
		expect(result.rows[0]).toMatchObject({ quantity: 50, total: 3000, vat: 0 });
	});

	it('skips invoices it cannot export, with a reason', () => {
		const result = buildExport(
			[
				invoice({ InvoiceNo: 'A', CurrencyCode: 'USD' }),
				invoice({ InvoiceNo: 'B', CustomerRegNo: null }),
				invoice({ InvoiceNo: 'C', CustomerRegNo: '  ' }),
				invoice({ InvoiceNo: 'D', CustomerName: '' }),
				invoice({ InvoiceNo: 'E' }, [line({ UOMName: 'm3' })]),
				invoice({ InvoiceNo: 'F' }, [line({ Quantity: -5, AmountInclVat: -310, VatAmount: -60 })]),
				invoice({ InvoiceNo: 'G', DocumentDate: '2026-04-01T00:00:00' }),
				invoice({ InvoiceNo: 'H' }, [line({ ArticleCode: 'kyte' })])
			],
			Q1_2026,
			DECLARANT
		);

		expect(result.rows).toEqual([]);
		expect(result.skipped.map((s) => [s.invoiceNo, s.reason])).toEqual([
			['A', 'Valuuta on USD; eksportida saab ainult EUR-arveid.'],
			['B', 'Kliendil puudub registrikood.'],
			['C', 'Kliendil puudub registrikood.'],
			['D', 'Kliendil puudub nimi.'],
			['E', 'Rea metsamat ühik on "m3", mitte tm.'],
			['F', 'Negatiivne kogus või summa (kreeditarve?). Kreeditarveid ei ekspordita.'],
			['G', 'Arve kuupäev 01.04.2026 jääb väljapoole perioodi 2026 Q1.'],
			['H', 'Puudub metsamat rida.']
		]);
	});

	it('strips spaces from the registry code', () => {
		const result = buildExport([invoice({ CustomerRegNo: ' 876 54321 ' })], Q1_2026, DECLARANT);
		expect(result.rows[0].buyerCode).toBe('87654321');
	});

	it('orders rows by date, then invoice number', () => {
		const result = buildExport(
			[
				invoice({ InvoiceNo: '10', DocumentDate: '2026-02-01' }),
				invoice({ InvoiceNo: '9', DocumentDate: '2026-02-01' }),
				invoice({ InvoiceNo: '1', DocumentDate: '2026-03-01' })
			],
			Q1_2026,
			DECLARANT
		);
		expect(result.rows.map((r) => r.documentNo)).toEqual(['9', '10', '1']);
	});

	it('totals both the rounded and the exact values', () => {
		const result = buildExport(
			[
				twoLineInvoice(),
				invoice({}, [line({ Quantity: 0.6, AmountInclVat: 37.2, VatAmount: 7.2 })])
			],
			Q1_2026,
			DECLARANT
		);
		expect(result.totals).toEqual({
			rounded: { quantity: 20, total: 1526, vat: 295 },
			exact: { quantity: '20', total: '1526.44', vat: '295.44' }
		});
	});

	it('requires a declarant code', () => {
		expect(() => buildExport([], Q1_2026, ' ')).toThrow('Deklarandi kood puudub.');
	});

	it('exports the lines of the chosen item', () => {
		const result = buildExport(
			[
				invoice({}, [
					line({ ArticleCode: 'palk', Quantity: 7, AmountInclVat: 620, VatAmount: 120 }),
					line({ Quantity: 99 })
				])
			],
			Q1_2026,
			DECLARANT,
			'palk'
		);
		expect(result.rows.map((r) => [r.quantity, r.total, r.vat])).toEqual([[7, 620, 120]]);
	});

	it('skips invoices without a line for the chosen item', () => {
		const result = buildExport([invoice()], Q1_2026, DECLARANT, 'palk');
		expect(result.skipped.map((s) => s.reason)).toEqual(['Puudub palk rida.']);
	});
});

describe('XSD validation', () => {
	it('accepts a quarter with sales', async () => {
		const { xml } = buildExport(
			[twoLineInvoice(), invoice({ DocumentDate: '2026-01-15' })],
			Q1_2026,
			DECLARANT
		);
		await expectSchemaValid(xml);
	});

	it('accepts an empty quarter', async () => {
		const { xml } = buildExport([], Q1_2026, DECLARANT);
		expect(xml).toContain('<MMM/>\n  <MMO/>\n  <ROM/>\n  <ROO/>');
		await expectSchemaValid(xml);
	});

	it('escapes special characters and keeps Estonian letters', async () => {
		const name = 'Õun & Pärn <Šokk> "Žürii" Müük\'s';
		const { xml } = buildExport([invoice({ CustomerName: name })], Q1_2026, DECLARANT);
		expect(xml).toContain(
			'<Ostja_nimi>Õun &amp; Pärn &lt;Šokk&gt; &quot;Žürii&quot; Müük&apos;s</Ostja_nimi>'
		);
		await expectSchemaValid(xml);
	});

	it('rejects unrounded numbers, which is why we round', async () => {
		const { xml } = buildExport([twoLineInvoice()], Q1_2026, DECLARANT);
		const result = await validate(xml.replace('<kogus>19</kogus>', '<kogus>19.4</kogus>'));
		expect(result.valid).toBe(false);
	});
});

describe('listWarnings', () => {
	it('is empty for a EUR invoice with a registry code', () => {
		expect(listWarnings({ CurrencyCode: 'EUR', CustomerRegNo: '87654321' })).toEqual([]);
	});

	it('flags a missing or blank registry code', () => {
		expect(listWarnings({ CurrencyCode: 'EUR', CustomerRegNo: null })).toEqual([
			'Kliendil puudub registrikood.'
		]);
		expect(listWarnings({ CurrencyCode: 'EUR', CustomerRegNo: '  ' })).toHaveLength(1);
	});

	it('flags other currencies, together with other problems', () => {
		expect(listWarnings({ CurrencyCode: 'SEK', CustomerRegNo: '' })).toEqual([
			'Valuuta on SEK; eksportida saab ainult EUR-arveid.',
			'Kliendil puudub registrikood.'
		]);
	});

	it('uses the same wording as the export', () => {
		const noCode = invoice({ CustomerRegNo: null });
		const sek = invoice({ CurrencyCode: 'SEK' });
		const result = buildExport([noCode, sek], Q1_2026, DECLARANT);
		expect(result.skipped.map((s) => s.reason)).toEqual([
			...listWarnings(noCode.Header),
			...listWarnings(sek.Header)
		]);
	});
});

describe('checkInvoice', () => {
	it('is null for an invoice the export includes', () => {
		expect(checkInvoice(twoLineInvoice())).toBeNull();
		expect(checkInvoice(invoice(), Q1_2026)).toBeNull();
	});

	it('uses the quarter of the invoice date when none is given', () => {
		expect(checkInvoice(invoice({ DocumentDate: '2026-08-12T00:00:00' }))).toBeNull();
		expect(checkInvoice(invoice({ DocumentDate: '2026-08-12T00:00:00' }), Q1_2026)).toBe(
			'Arve kuupäev 12.08.2026 jääb väljapoole perioodi 2026 Q1.'
		);
	});

	it('gives the reason for invoices the export skips', () => {
		expect(checkInvoice(invoice({ CurrencyCode: 'SEK' }))).toBe(
			'Valuuta on SEK; eksportida saab ainult EUR-arveid.'
		);
		expect(checkInvoice(invoice({ CustomerRegNo: null }))).toBe('Kliendil puudub registrikood.');
		expect(checkInvoice(invoice({}, [line({ UOMName: 'rm' })]))).toBe(
			'Rea metsamat ühik on "rm", mitte tm.'
		);
		expect(checkInvoice(invoice({}, [line({ ArticleCode: 'transport' })]))).toBe(
			'Puudub metsamat rida.'
		);
		expect(checkInvoice(invoice({ DocumentDate: 'soon' }))).toBe('Vigane arve kuupäev "soon".');
	});

	it('agrees with buildExport', () => {
		const invoices = [
			invoice(),
			invoice({ CurrencyCode: 'SEK' }),
			invoice({ CustomerRegNo: ' ' }),
			invoice({}, [line({ Quantity: -2, AmountInclVat: -2.48, VatAmount: -0.48 })]),
			invoice({ DocumentDate: '2026-04-01T00:00:00' })
		];
		const result = buildExport(invoices, Q1_2026, DECLARANT);
		const reasons = new Map(result.skipped.map((s) => [s.invoiceId, s.reason]));
		for (const inv of invoices) {
			expect(checkInvoice(inv, Q1_2026)).toBe(reasons.get(inv.Header.SIHId) ?? null);
		}
		expect(reasons.size).toBe(4);
	});
});
