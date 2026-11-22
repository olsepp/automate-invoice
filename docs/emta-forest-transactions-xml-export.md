# Feature spec: EMTA forest transactions XML export

## Goal

Add an export that turns the app's **sales invoices** into an XML file the user can upload to e-MTA as the annual **forest transactions notice** (_Raieõiguse ning metsamaterjali müügi- ja ostutehingute teatis_, often called _metsatehingute teatis_). EMTA is the Estonian Tax and Customs Board, and e-MTA is its online self-service portal.

The downloaded file must validate against EMTA's XSD and be accepted by the e-MTA upload without manual editing.

EMTA has no API for this notice. The user downloads the file from our app and uploads it in e-MTA by hand. This feature only produces the file.

## Authoritative sources

Download these files and commit them to the repo, for example under `resources/emta/`. Treat the XSD as the source of truth. If anything in this document conflicts with the XSD, the XSD wins.

| What                                                                                                         | URL                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| XSD (the file is named `.xml`, but its content is an XML Schema)                                             | https://www.emta.ee/sites/default/files/documents/2021-02/metsainfo_xml_andmetabeli_kirjeldus.xml                          |
| Sample file 1                                                                                                | https://www.emta.ee/sites/default/files/documents/2021-02/metsainfo_xml_andmetabeli_naidis.xml                             |
| Sample file 2 (test data only: contains placeholder strings and negative numbers, so do not copy its values) | https://www.emta.ee/sites/default/files/documents/2021-02/metsainfo_xml_andmetabeli_naidis_2.xml                           |
| Filling guide (PDF, Estonian)                                                                                | https://www.emta.ee/sites/default/files/documents/2021-02/raieoiguse_metsamaterjali_muugi_ostu_teatise_taitmise_juhend.pdf |
| EMTA info page                                                                                               | https://www.emta.ee/ariklient/maksud-ja-tasumine/muud-maksud-ja-nouded/metsatehingud                                       |

> ⚠️ The element names and restrictions below were read from the XSD indirectly, not copied byte for byte. **Before you write the serializer, open the committed XSD and confirm every element name, its order and its restrictions.** Pay attention to the odd spelling `Ostja_rikk`, which is in the schema with two k's, and to the mixed casing (`Ostja_*` vs `myyja_*`).

## Scope

- **In scope:** sales invoices for **forest material** (section `MMM`) and for **cutting rights** (section `ROM`).
- **Out of scope for now:** purchases (`MMO`, `ROO`). Still emit those containers empty, as described below.
- **Not forest material:** processed wood is excluded. Examples are split or cut firewood, wood chips, boards and beams. Forest material, as defined in the Forest Act § 28(2), is felled trees, stems, stem sections from cross-cutting, and logging residue. The export must include only invoice lines whose product is classified as forest material or as a cutting right. This implies the app needs a product or line classification. See open questions.

## File-level rules

- **Encoding:** UTF-8, with the declaration `<?xml version="1.0" encoding="UTF-8"?>`.
- **Namespace:** none. The XSD has no `targetNamespace`, so do not add `xmlns` to the root.
- **Files per quarter:** one file per declarant per **quarter**. The header holds a single `Aasta` and a single `Kvartal`. The notice is filed once a year by 10 January, broken down by quarter, so a full year means four files.
- **Suggested filename:** `metsatehingud_{registrikood}_{YYYY}_Q{n}.xml`.
- **Element order:** must exactly follow the XSD `xs:sequence`. Write elements in a fixed order. Do not iterate over a map or dictionary.
- **Optional elements:** omit them entirely when empty. Never emit `<Ostja_kood></Ostja_kood>` or `<Ostja_kood/>`.
- **Numbers:** plain integers only, with no decimals, thousands separators, spaces or currency symbols.
- **Dates:** `YYYY-MM-DD` (`xs:date`), with no time and no timezone.
- **Escaping:** XML-escape all text values, such as `&` in company names. Use a real XML library rather than string concatenation.

## Structure

```
Deklaratsioon
├── Aasta                 required   xs:gYear, e.g. 2026
├── Kvartal               required   int 1–4
├── Deklarandi_kood       required   string: our user's registry code (or personal code)
├── Kommentaar            optional   string, max 2000
├── MMM                   forest material SALES      → 0..n MMMTehing
├── MMO                   forest material PURCHASES  → 0..n MMOTehing   (emit empty)
├── ROM                   cutting right SALES        → 0..n ROMTehing
└── ROO                   cutting right PURCHASES    → 0..n ROOTehing   (emit empty)
```

The schema does not define the section codes. The meanings above (MM = _metsamaterjal_, RO = _raieõigus_, M = _müük_ (sale), O = _ost_ (purchase)) are inferred from EMTA's filling guide: in the sales tables the counterparty is the **buyer**, and `MMM` and `ROM` are the sections with buyer (`Ostja_*`) fields.

**Containers:** always emit all four containers in the order `MMM`, `MMO`, `ROM`, `ROO`, as empty elements (`<MMO/>`) when they have no transactions. Confirm this against the XSD's `minOccurs`. If the containers turn out to be optional, emitting them empty is still valid.

### `MMMTehing`: forest material sale

Elements in this exact order:

| #   | Element                | Req.         | Type / limits       | Source in our app                                                                       |
| --- | ---------------------- | ------------ | ------------------- | --------------------------------------------------------------------------------------- |
| 1   | `Ostja_kood`           | optional*    | string ≤ 50         | Buyer's registry code (companies) or personal code (individuals)                        |
| 2   | `Ostja_synnikuupaev`   | optional*    | date                | Buyer's date of birth. Use only for a foreign individual with no Estonian personal code |
| 3   | `Ostja_eesnimi`        | optional     | string ≤ 200        | Buyer's first name (individuals only)                                                   |
| 4   | `Ostja_nimi`           | optional     | string ≤ 200        | Company name, or an individual's surname                                                |
| 5   | `Ostja_rikk`           | **required** | exactly 2 chars     | Buyer's country, as ISO 3166-1 alpha-2 (`EE`, `FI`, `SE`, …)                            |
| 6   | `tehingu_kuupaev`      | **required** | date                | Transaction date. See the rules below                                                   |
| 7   | `tehingu_dokumendi_nr` | **required** | string ≤ 50         | Invoice number                                                                          |
| 8   | `kogus`                | **required** | int ≥ 0, ≤ 8 digits | Quantity in solid cubic metres (tm), whole number                                       |
| 9   | `kogu_maksumus`        | **required** | int ≥ 0, ≤ 8 digits | Total value in whole euros, **including VAT**                                           |
| 10  | `kaibemaks`            | **required** | int ≥ 0, ≤ 8 digits | VAT amount in whole euros (0 if none)                                                   |

\* Business rule: always send either `Ostja_kood` or `Ostja_synnikuupaev`. Also send a name: `Ostja_nimi` for companies, and `Ostja_eesnimi` plus `Ostja_nimi` for individuals. The XSD makes these optional, but EMTA's guide requires the buyer to be identified. If both a code and a name are unavailable, fail validation in the app rather than produce the file.

### `ROMTehing`: cutting right sale

The fields are the same as `MMMTehing` but **without `Ostja_rikk`**, and with one extra field at the end:

| #   | Element                                                           | Req.         | Type / limits       | Source                                                                                |
| --- | ----------------------------------------------------------------- | ------------ | ------------------- | ------------------------------------------------------------------------------------- |
| 1–4 | `Ostja_kood`, `Ostja_synnikuupaev`, `Ostja_eesnimi`, `Ostja_nimi` | as above     | as above            | as above                                                                              |
| 5   | `tehingu_kuupaev`                                                 | **required** | date                | See the rules below                                                                   |
| 6   | `tehingu_dokumendi_nr`                                            | **required** | string ≤ 50         | Invoice or contract number                                                            |
| 7   | `kogus`                                                           | **required** | int ≥ 0             | **Estimated** volume in tm                                                            |
| 8   | `kogu_maksumus`                                                   | **required** | int ≥ 0             | Total in whole euros, including VAT                                                   |
| 9   | `kaibemaks`                                                       | **required** | int ≥ 0             | VAT in whole euros                                                                    |
| 10  | `metsateatis`                                                     | **required** | string, 10–25 chars | Forest notification number (_metsateatise number_) for the stand the right applies to |

### `MMOTehing` / `ROOTehing` (purchases: not populated now)

For reference, in case purchases are added later. The fields are `myyja_kood`, `myyja_synnikuupaev`, `myyja_eesnimi`, `myyja_nimi`, `tehingu_kuupaev`, `tehingu_dokumendi_nr`, `kogus`, `kogu_maksumus`, `kaibemaks`, and for `ROOTehing` also `metsateatis`. There is no country field. Purchases from foreign sellers must **not** be included, because e-MTA rejects files that contain them.

## Mapping rules (invoice → transaction)

1. **One row per invoice per section.** EMTA requires each transaction on its own row. If one invoice contains several forest-material lines (different assortments), sum them into one `MMMTehing`. If one invoice contains both forest material and a cutting right, emit one `MMMTehing` and one `ROMTehing` with the same `tehingu_dokumendi_nr`.
2. **Quarter assignment:** by `tehingu_kuupaev`, not by invoice date, if the two differ.
3. **`tehingu_kuupaev`:**
   - Forest material: the earliest of (a) the goods being dispatched or made available to the buyer, or (b) a full or partial payment being received.
   - Cutting right: the earliest of (a) the cutting right being transferred, or (b) a full or partial payment being received.
   - Intra-EU supply of goods to a VAT-registered buyer in another member state: the 15th day of the month after dispatch, or the invoice date if the invoice was issued earlier.
   - If the app only knows the invoice date, use it, and list this as a known limitation.
4. **Quantity (`kogus`):** solid cubic metres (tm). If the invoice is in loose cubic metres (stacked or loose volume), convert at **3.0 loose m³ = 1 tm** for this purpose. Round half up to an integer at the very end, after summing lines. Never truncate.
5. **Money:** `kogu_maksumus` is the gross amount **including VAT**, and `kaibemaks` is the VAT. Compute both from exact (decimal) invoice totals, then round each half up to whole euros. Use `Decimal` or integer cents, never floats.
6. **Domestic reverse-charge VAT** (timber sold between Estonian VAT-registered businesses): the seller charges no VAT on the invoice, so `kaibemaks` = `0` and `kogu_maksumus` = the invoice total. ⚠️ Confirm this with EMTA or an accountant (see open questions).
7. **Foreign buyers:** set `Ostja_rikk` to the buyer's country. If the buyer has no Estonian code, put their foreign registry code in `Ostja_kood`. For foreign individuals without a code, use `Ostja_synnikuupaev`.
8. **Credit notes / negative amounts:** the XSD forbids negative values (`minInclusive 0`). Do not emit credit notes as separate rows. Net them against the original invoice. If the net amount is 0, drop the row. Flag any credit note that cannot be matched to an invoice.
9. **Counterparty code:** strip spaces and keep only the identifier itself. Remove prefixes like `EE` unless they are part of a foreign code.

## Example (Q4 2026, one timber sale, one cutting right sale)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Deklaratsioon>
  <Aasta>2026</Aasta>
  <Kvartal>4</Kvartal>
  <Deklarandi_kood>12345678</Deklarandi_kood>
  <MMM>
    <MMMTehing>
      <Ostja_kood>87654321</Ostja_kood>
      <Ostja_nimi>Puiduostja OÜ</Ostja_nimi>
      <Ostja_rikk>EE</Ostja_rikk>
      <tehingu_kuupaev>2026-11-03</tehingu_kuupaev>
      <tehingu_dokumendi_nr>ARVE-2026-118</tehingu_dokumendi_nr>
      <kogus>240</kogus>
      <kogu_maksumus>14640</kogu_maksumus>
      <kaibemaks>2640</kaibemaks>
    </MMMTehing>
  </MMM>
  <MMO/>
  <ROM>
    <ROMTehing>
      <Ostja_kood>11223344</Ostja_kood>
      <Ostja_nimi>Metsaühistu MTÜ</Ostja_nimi>
      <tehingu_kuupaev>2026-12-01</tehingu_kuupaev>
      <tehingu_dokumendi_nr>ARVE-2026-131</tehingu_dokumendi_nr>
      <kogus>500</kogus>
      <kogu_maksumus>30500</kogu_maksumus>
      <kaibemaks>5500</kaibemaks>
      <metsateatis>1234567890123</metsateatis>
    </ROMTehing>
  </ROM>
  <ROO/>
</Deklaratsioon>
```

The example values are made up. Every number is an integer, and gross = net × 1.22 at the 22% VAT rate.

## Export UX

- The user picks a **year** and a **quarter** (default: the last completed quarter). Optionally offer "whole year", which downloads four files, one per quarter, or a zip.
- Before downloading, show a summary per section: number of rows, total tm, total € and total VAT.
- List the invoices that were **skipped** and why: not forest material, missing buyer code, a cutting-right sale missing its `metsateatis`, an unmatched credit note, and so on. Let the user fix the data and re-export.
- Show a short note at download: _"e-MTA may replace data you've already entered by hand for this quarter. Include all of the quarter's sales in the file, and check the totals in e-MTA before submitting."_

## Validation & acceptance criteria

- [ ] Every generated file validates against the committed XSD: `xmllint --noout --schema resources/emta/metsainfo_xml_andmetabeli_kirjeldus.xml out.xml`. Run this in unit tests for every fixture, and in the export code path before serving the download. Never serve an invalid file.
- [ ] Element names and order match the XSD exactly (a snapshot test against a known-good fixture).
- [ ] Every number is an integer ≥ 0 with at most 8 digits. Amounts and quantities are rounded half up, with no float arithmetic.
- [ ] Optional empty fields are omitted, not emitted as empty elements.
- [ ] All four section containers are present and in order, even when empty.
- [ ] `ROMTehing` rows always have `metsateatis` of 10–25 characters. Invoices without one are skipped and reported.
- [ ] Non-forest-material lines (processed wood) never appear in the file.
- [ ] Credit notes are netted, and no negative values appear.
- [ ] Special characters (`&`, `<`, `"`, `õ ä ö ü š ž`) round-trip correctly in UTF-8.
- [ ] Test fixtures cover: a domestic company buyer, a domestic individual buyer, a foreign company buyer, a foreign individual identified by birth date, a reverse-charge (0 VAT) sale, a mixed invoice (timber + cutting right), a loose-m³ conversion, a credit note, and an empty quarter (all containers empty).
- [ ] **Manual check before release:** upload one generated file to e-MTA, either in the e-MTA training environment (koolitus.emta.ee) or as a draft in production without submitting, and confirm it is accepted.

## Open questions (resolve before or during implementation)

1. **Product classification:** how does the app tell forest material apart from processed wood and from a cutting right on an invoice line? A field on the product or the line is needed.
2. **Where `metsateatis` lives:** do cutting-right invoices store the forest notification number? If not, add a field.
3. **Reverse-charge VAT:** confirm with EMTA or an accountant that `kaibemaks` = 0 and gross = invoice total is correct for domestic reverse-charge timber sales.
4. **Delivery date:** does the app store a dispatch or delivery date and a payment date separately from the invoice date? If so, use the earliest, as in mapping rule 3.
5. **Buyer VAT number:** EMTA's guide asks for the buyer's VAT number on sales to VAT-registered buyers, but the XSD has no field for it. Confirm nothing is missing by checking the committed XSD.
6. **Empty containers:** confirm in the XSD that `MMM`, `MMO`, `ROM` and `ROO` are required, or optional. Either way, emitting them empty should validate.
7. **Upload behaviour:** EMTA doesn't document whether an XML upload adds to or replaces data already entered by hand in e-MTA. The UX note above covers this, but confirm it during the manual e-MTA test.
