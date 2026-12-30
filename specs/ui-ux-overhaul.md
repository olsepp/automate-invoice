# Spec: UI/UX overhaul

> The page flow (steps, custom ranges, export panel) was later replaced by [step-flow.md](step-flow.md).

## Goal

The app works, but it looks and feels like a prototype: unstyled controls, an 11-column table, raw Merit field dumps, export controls placed above the list they depend on, and errors shown as raw API text. This spec turns it into a calm, polished tool that walks the user through one obvious path:

1. **Pick a period** (a quarter, or a custom range).
2. **Review the invoices** in that period.
3. **Export the e-MTA XML** at the end of the same page.

Every state along the way (empty, loading, error, partial data, success) has a designed look. Nothing jumps, flashes or shows raw JSON.

## Non-goals

- No changes to the export logic in [src/lib/emta.ts](../src/lib/emta.ts) or the Merit client in [src/lib/server/merit.ts](../src/lib/server/merit.ts), beyond what is listed here.
- No i18n. The UI stays in English, with Estonian number formatting (see Formatting).
- No dark mode. The design tokens below make it easy to add later.
- No auth, no multi-company support, no new export sections (MMO, ROM, ROO).

## Who uses it and how

One person (the owner or their bookkeeper) opens the app a few times a year, usually right after a quarter ends or before the 10 January deadline. They want to answer two questions quickly: _"Are all the forest-material sales for this quarter here and correct?"_ and _"Give me the file for e-MTA."_ They are not developers. They know Merit and e-MTA, and they fix data problems in Merit, not in this app.

Design for that: the right quarter should already be selected, the next step should always be visible, and every warning should say what to do about it.

## Current problems (what this spec fixes)

| #   | Problem                                                                                                                | Where                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | The default range (1st of last month → today) usually spans two quarters, so the export is blocked on first load.      | [+page.svelte:13-14](../src/routes/+page.svelte#L13-L14)                               |
| 2   | Nothing loads until the user presses "Load invoices"; the quarter select and date inputs look equally important.       | [+page.svelte:144-171](../src/routes/+page.svelte#L144-L171)                           |
| 3   | The export section sits **above** the invoice list, though it depends on the user having reviewed the list.            | [+page.svelte:177](../src/routes/+page.svelte#L177)                                    |
| 4   | The list has 11 equal-weight columns, no totals, no empty state, no loading state beyond the button label.             | [+page.svelte:313-355](../src/routes/+page.svelte#L313-L355)                           |
| 5   | Errors show raw Merit text, which can be a stack trace.                                                                | [merit.ts:44-55](../src/lib/server/merit.ts#L44-L55)                                   |
| 6   | A missing `DECLARANT_CODE` is only discovered after clicking "Prepare XML".                                            | [api/export/emta/+server.ts:24-26](../src/routes/api/export/emta/+server.ts#L24-L26)   |
| 7   | The invoice details page dumps every Merit header field as `key: value` and every line column, including internal IDs. | [invoices/[id]/+page.svelte](../src/routes/invoices/[id]/+page.svelte)                 |
| 8   | Navigating to an invoice shows no feedback while the server load waits for Merit.                                      | —                                                                                      |
| 9   | No app shell, no error page, no typography or colour system.                                                           | [+layout.svelte](../src/routes/+layout.svelte), [layout.css](../src/routes/layout.css) |

## Design direction

**Character:** a quiet, trustworthy accounting tool. Lots of whitespace, one accent colour, numbers that line up. Think "well-made internal tool", not "marketing site".

### Tokens

Define these in [layout.css](../src/routes/layout.css) with Tailwind v4's `@theme`, so components use semantic names (`bg-surface`, `text-muted`, `bg-accent`) instead of raw palette classes.

| Token                 | Value (suggested)                               | Use                                           |
| --------------------- | ----------------------------------------------- | --------------------------------------------- |
| `--color-canvas`      | stone-50                                        | Page background                               |
| `--color-surface`     | white                                           | Cards, table                                  |
| `--color-border`      | stone-200                                       | Card borders, table dividers                  |
| `--color-ink`         | stone-900                                       | Primary text                                  |
| `--color-muted`       | stone-500                                       | Secondary text, labels, exact values          |
| `--color-accent`      | a deep forest green (≈ emerald-800 / `#1f5f45`) | Primary buttons, selected quarter, focus ring |
| `--color-accent-soft` | accent at ~8%                                   | Selected backgrounds, highlighted lines       |
| `--color-warning-*`   | amber-50 / 300 / 900                            | Partial quarter, skipped invoices             |
| `--color-danger-*`    | red-50 / 300 / 800                              | Errors                                        |
| `--color-success-*`   | green-50 / 700                                  | Paid badge, "ready" state                     |
| `--radius-card`       | 0.75rem                                         | Cards                                         |
| `--radius-control`    | 0.5rem                                          | Buttons, inputs                               |
| `--font-sans`         | Inter Variable, then the system UI stack        | All text                                      |

### Typography and numbers

- Add `@fontsource-variable/inter` and import it in [+layout.svelte](../src/routes/+layout.svelte) (self-hosted, no external CDN).
- Every numeric column and stat uses `tabular-nums` and is right-aligned.
- Scale: page title `text-2xl font-semibold tracking-tight`; section title `text-lg font-semibold`; body `text-sm`; labels and captions `text-xs text-muted uppercase tracking-wide` (labels only, sparingly).

### Icons

Add `@lucide/svelte` for a small, consistent icon set: `Calendar`, `ChevronLeft`, `ChevronRight`, `RefreshCw`, `Download`, `FileCode`, `TriangleAlert`, `CircleCheck`, `CircleX`, `ExternalLink`, `ArrowDown`, `Search`. Icons are 16px inline with text and are `aria-hidden` unless they are the only content of a button (then the button gets an `aria-label`).

### Motion

- Use `svelte/transition` (`fade`, `slide`) with 150–200 ms durations for content that appears or disappears: alerts, the export result, the "custom range" panel.
- No motion on table rows (lists can have hundreds of rows).
- Respect `prefers-reduced-motion`: wrap transitions so their duration is 0 when it is set (a small `motion()` helper in `#lib/motion.ts` that returns the duration).

## App shell

[+layout.svelte](../src/routes/+layout.svelte) gets:

- A slim top bar on a white surface with a bottom border: app name **"Sales invoice processor"** on the left with a small accent-coloured mark, and on the right the declarant code as muted text (`Declarant 12345678`), or a warning badge `Declarant code not set` that links to the setup note in step 3.
- Browser tab titles: "Sales invoice processor" on the main page, and "Invoice 1002 · Sales invoice processor" on a details page. The package name doesn't change.
- A main column `max-w-5xl mx-auto px-4 sm:px-6 py-8`.
- A **navigation progress bar**: a 2px accent bar fixed at the top of the viewport, shown while `navigating` (from `$app/state`) is non-null for more than ~150 ms. This fixes the silent wait when opening an invoice.

The layout needs the declarant status, so add `src/routes/+layout.server.ts` returning `{ declarantCode: DECLARANT_CODE ?? null }`. The code is the user's own registry code, shown only to them, so exposing it to the page is fine.

Add [src/routes/+error.svelte](../src/routes/+error.svelte): a centred card with the status, a human message, and a "Back to invoices" button. For 404: "This invoice doesn't exist or was deleted in Merit." For 502: "Merit didn't respond as expected. Try again in a moment." with the raw message in a collapsed "Technical details" `<details>`.

## Main page: the three-step flow

One page, three stacked cards, each with a numbered step header. The step number is a small circle: filled accent when the step is done, outlined when it is current, muted when it is not reachable yet.

```
┌─────────────────────────────────────────────────────────────────┐
│ ■ Sales invoice processor                     Declarant 12345678│
└─────────────────────────────────────────────────────────────────┘

  Forest material sales
  Sales invoices in Merit with a metsamat line, exported for e-MTA.

  ┌─ ① Period ───────────────────────────────────────────────────┐
  │  ‹  2026  ›    [ Q1 ] [ Q2 ] [■Q3■] [ Q4 · in progress ]       │
  │                1 Jul – 30 Sep 2026          Custom range ▾    │
  └──────────────────────────────────────────────────────────────┘

  ┌─ ② Invoices ──────────────────────────────── ⟳ Refresh ──────┐
  │  42 invoices   Net 118 402,10 €   VAT 26 048,46 €            │
  │  Total 144 450,56 €   3 unpaid                                │
  │  [🔍 Search customer or number      ]     Continue to export ↓ │
  │  ─────────────────────────────────────────────────────────── │
  │  No      Date        Customer               Total   Status    │
  │  1001    3 Jul 2026  Puiduostja OÜ       14 640,00  Paid      │
  │                      87654321                                 │
  │  1002 ⚠  5 Jul 2026  Metsamees AS         2 196,00  Unpaid    │
  │                      no registry code                         │
  │  …                                                            │
  └──────────────────────────────────────────────────────────────┘

  ┌─ ③ e-MTA export ─────────────────────────────────────────────┐
  │  Forest transactions notice, 2026 Q3                          │
  │  42 invoices will be checked. One file covers one quarter.    │
  │                                         [ Prepare XML file ]  │
  └──────────────────────────────────────────────────────────────┘
```

### State and URL

- The selected period lives in the URL: `/?from=2026-07-01&to=2026-09-30`. This survives reloads, works with the back button, and lets the details page link back to the same period.
- With no query, the period defaults to the **last completed quarter** (today, 2026-11-22, that is 2026 Q3). Invalid or reversed params fall back to the default and the URL is corrected with `replaceState`.
- Changing the period calls `goto('?from=…&to=…', { replaceState: false, keepFocus: true, noScroll: true })`.
- Parsing and defaulting go in a pure, unit-tested module `#lib/period.ts`: `parsePeriod(url, today)`, `defaultPeriod(today)`, `periodLabel(from, to)` (e.g. "2026 Q3" or "3 Jul – 15 Aug 2026"), and the year/quarter helpers the picker needs. Reuse `quarterOf`, `quarterRange` and `quarterOfRange` from [emta.ts](../src/lib/emta.ts); move them to `period.ts` only if that reads better, and update imports.
- Invoice lists are cached client-side in a module-level map keyed by `from|to` (`#lib/invoice-cache.svelte.ts`), so returning from an invoice page or re-selecting a quarter is instant. This replaces the current `Snapshot`. The cache is cleared for a key by "Refresh" and after "Prepare XML" (so the list and the export agree).
- Requests are cancellable: a new period aborts the in-flight list request (`AbortController`), so a slow response for an old period can never overwrite a newer one.

### Step 1: Period

- **Year stepper**: `‹ 2026 ›`. The next-year button is disabled for the current year.
- **Quarter segmented control**: Q1–Q4 for the shown year, built as a radio group (`role="radiogroup"`, arrow keys move between quarters). Future quarters are disabled. The current quarter shows a muted `in progress` suffix.
- Selecting a quarter **loads immediately**; there is no "Load" button for quarters.
- Under the control, the resolved dates in words: `1 Jul – 30 Sep 2026`.
- **Custom range** is a text button that slides open two date inputs and an **Apply** button. Apply is disabled until both dates are valid and `from ≤ to`; an inline hint explains why. When a custom range is active, the quarter control shows no selection, and the custom panel stays open showing the range. If the custom range exactly matches a quarter, select that quarter instead.
- Ranges longer than about a year get a muted hint: "Long ranges take longer to load from Merit."

### Step 2: Invoices

**Header row:** step title, period label, and a `Refresh` ghost button (spins while loading) on the right.

**Summary strip** (stat tiles in one row, wrapping on mobile): invoice count, net, VAT, total, unpaid count. Sums are for EUR invoices; if any invoice is in another currency, add a muted line "+ 2 invoices in other currencies, not included in totals".

**Toolbar:** a search field that filters by invoice number or customer name (client-side, case-insensitive, diacritic-insensitive so "oue" matches "õue"), and on the right a `Continue to export ↓` link that smooth-scrolls to step 3. With an active filter, show "Showing 5 of 42" and a clear button. The filter never affects the export.

**Table:** 6 columns instead of 11.

| Column   | Content                                                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| No       | Invoice number, medium weight. A warning icon after it if the row has a likely export problem (see below), with a tooltip and a visually hidden text. |
| Date     | Document date, formatted (`3 Jul 2026`).                                                                                                              |
| Customer | Name, with the registry code below it in muted text, or "no registry code" in warning colour.                                                         |
| Net      | Right-aligned, hidden below `md`.                                                                                                                     |
| Total    | Right-aligned. If the currency isn't EUR, show it as a suffix (`1 200,00 SEK`).                                                                       |
| Status   | Badge: `Paid` (success), `Unpaid` (neutral), `Overdue` (warning, when unpaid and `DueDate` < today). Unpaid badges show the due date in the tooltip.  |

- The VAT number, VAT amount, currency and due date columns are dropped from the table; they are on the details page.
- Sticky table header inside the card. Rows have a hover background and the whole row is a link (keep the current `::after` technique). Keyboard focus on the link shows a visible ring on the row.
- **Sortable** by No, Date, Customer and Total via header buttons with `aria-sort`. Default: date ascending, then invoice number (numeric), matching the export's order.
- On small screens the card scrolls horizontally rather than squashing columns.
- **Likely export problems** are flagged early using only list fields: customer has no registry code, or currency isn't EUR. Put this in one helper in `#lib/emta.ts` (`listWarnings(item: InvoiceListItem): string[]`) that reuses the same wording as `mapInvoice`, so the list and the export never disagree in tone. The export result stays the authority; these flags are hints. Show a count in the summary strip: "2 may be skipped in the export".

**States:**

- _Loading (first load for a period):_ summary tiles and 6 table rows as skeleton blocks (pulsing `bg-stone-100`), same height as real content, so nothing shifts.
- _Reloading (Refresh, or a cached list being revalidated):_ keep the current rows visible at reduced opacity with a thin progress bar at the top of the card.
- _Empty:_ a centred illustration-free empty state: "No forest material invoices in 2026 Q3." with the hint "Only invoices with a line for item `metsamat` are listed." The export step stays available (an empty quarter file is valid).
- _Error:_ a danger callout in the card: a friendly sentence ("Couldn't load invoices from Merit."), a `Try again` button, and the raw message in a collapsed "Technical details". Step 3 is disabled while step 2 has no data.

### Step 3: e-MTA export

Always rendered at the end of the page. Its body depends on the period and on progress.

**Preparing is always a separate, explicit action.** It makes one Merit request per invoice to fetch lines, so it never runs on its own: not on page load, not when the period changes, not after Refresh. Until the user clicks `Prepare XML file`, the page only makes the list request.

**Not configured** (no declarant code): a warning callout: "Add your registry code as `DECLARANT_CODE` in `.env` and restart the app to enable the export." The button is not shown. This replaces discovering it via a 500 on click.

**Range spans more than one quarter:** a neutral callout "One file covers one calendar quarter. This range covers 2026 Q2 and Q3." followed by one button per quarter touched (`Use 2026 Q2`, `Use 2026 Q3`) that switches the period. Ranges touching more than 4 quarters show only the text and a `Pick a quarter` link that scrolls to step 1.

**Ready:**

- Title: "Forest transactions notice, 2026 Q3".
- Sub-line: "42 invoices will be checked. This fetches each invoice from Merit and can take up to a minute."
- Contextual warnings above the button, each a warning callout:
  - Partial quarter: "This range covers only part of 2026 Q3. If e-MTA replaces the quarter's data on upload, sales outside the range would be missing." with a `Use the full quarter` button.
  - Quarter in progress: "2026 Q4 isn't over yet. Sales made after today won't be in this file."
- Primary button: `Prepare XML file`.

**Preparing:** the button shows a spinner and "Preparing…"; below it, an indeterminate progress bar and "Checking 42 invoices in Merit…". The rest of the page stays usable. Changing the period aborts the request.

**Prepared:** the result slides in.

1. **Status line**: a success check and "Ready: 40 transactions" or, with skipped invoices, a warning icon and "40 transactions, 2 invoices skipped".
2. **Totals tiles** (rounded values from the file, large): rows, quantity (tm), total incl. VAT (€), VAT (€). Under each, Merit's exact value in muted text: "Merit: 1 201,4". This replaces the two-row totals table.
3. **Skipped invoices** (only if any): a warning callout titled "2 invoices were skipped. Fix them in Merit, then prepare again." Each item is a row with the invoice number (link to details), customer, and the reason. A `Prepare again` button at the bottom of the callout.
4. **Transactions in the file**: a collapsed `<details>` with the rows table (Invoice, Date, Buyer, Reg no, tm, Total €, VAT €), exact values muted beside rounded ones, as today but styled like the main table.
5. **XML preview**: a collapsed `<details>` "View XML" with the file in a monospace, scrollable block (max-height ~24rem) and a `Copy` button that confirms with a check for 2 s.
6. **Before you upload** note, muted, with an info icon: the existing text about e-MTA possibly replacing hand-entered data and checking totals.
7. **Actions**: primary `Download metsatehingud_…_2026_Q3.xml` with a download icon, and a secondary `Prepare again`. After a download, the button briefly shows "Downloaded" with a check.

**Error:** a danger callout with a friendly sentence, `Try again`, and collapsed technical details, same pattern as step 2.

Any change of period clears the export result, as today.

## Invoice details page

Rework [invoices/[id]/+page.svelte](../src/routes/invoices/[id]/+page.svelte) from a field dump into a readable invoice.

```
  ← 2026 Q3 invoices

  Invoice 1002                                   [ Unpaid · due 4 Aug ]
  Metsamees AS · 87654321

  ┌──────────────┬──────────────┬──────────────┬──────────────┐
  │ Date         │ Net          │ VAT          │ Total        │
  │ 5 Jul 2026   │ 1 800,00 €   │ 396,00 €     │ 2 196,00 €   │
  └──────────────┴──────────────┴──────────────┴──────────────┘

  ┌─ Lines ────────────────────────────────────────────────────┐
  │ Item       Description        Qty   Unit  Price  VAT  Total│
  │▌metsamat   Palkmets kuusk     30    tm    60,00  …    …    │ ← accent bar
  │ transport  Transport           1    tk    …                │
  └────────────────────────────────────────────────────────────┘

  ┌─ Payments ─────────────────────────────────────────────────┐
  │ No payments yet.                                           │
  └────────────────────────────────────────────────────────────┘

  ▸ All fields from Merit
```

- **Back link**: "← 2026 Q3 invoices", linking to `/?from=…&to=…`. List links pass the period as query params on the details URL (`/invoices/[id]?from=…&to=…`) so the label and target are right. If the user arrived from the list (check with `afterNavigate`), the back link uses `history.back()` so scroll position is kept; otherwise it is a normal link. Without params it says "← Invoices" and goes to `/`.
- **Header**: invoice number as the title, customer name and registry code below, status badge on the right (same rules as the list).
- **Key figures**: a row of 4 tiles: date, net, VAT, total (with currency).
- **Lines**: a curated table with item code, description, quantity, unit, price, VAT and total. `metsamat` lines get an accent left border and soft accent background, with a small "Forest material" badge, since they are what the export uses. Confirm the exact Merit line field names (e.g. `Description`, `Price`, `Amount`, `TaxId`) from a real response before writing the columns; anything not shown here still appears in the raw view.
- **Payments**: a curated table (date, amount, method/bank if present) or "No payments yet."
- **Export check** (small callout): if this invoice would be skipped, say why, using the same reasons as `mapInvoice`. To avoid duplicating logic, export a `checkInvoice(details, quarter?)` wrapper from `emta.ts` that returns the skip reason or `null`; the details page server load can call it with the quarter of the invoice date.
- **All fields from Merit**: one collapsed `<details>` with today's key/value grid for the header and the full raw line and payment tables, for anything the curated view leaves out. The attachment line moves in here.
- Formatting of dates and amounts uses the shared formatters (below), not `format()` string replacement.

## Shared building blocks

Create small, unstyled-logic components in `src/lib/components/ui/` and feature components in `src/lib/components/`. Keep each one focused; use Svelte 5 runes and snippets (`{#snippet}` / `{@render}`) for slots.

| Component                    | Purpose                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/Button.svelte`           | Variants `primary`, `secondary`, `ghost`, `danger`; sizes `sm`, `md`; `loading` prop shows a spinner and sets `aria-busy`, keeps width stable. Renders `<a>` when `href` is given.                      |
| `ui/Card.svelte`             | Surface with border and radius; optional header snippet.                                                                                                                                                |
| `ui/Step.svelte`             | Card with the numbered step header and `status: 'current' \| 'done' \| 'locked'`.                                                                                                                       |
| `ui/Callout.svelte`          | `tone: info \| warning \| danger \| success`, icon, title, body snippet, optional actions snippet, optional `details` (collapsed technical text). `role="alert"` for danger, `role="status"` otherwise. |
| `ui/Badge.svelte`            | Small pill with tone.                                                                                                                                                                                   |
| `ui/Stat.svelte`             | Label, big value, optional muted secondary value.                                                                                                                                                       |
| `ui/Skeleton.svelte`         | Pulsing block with given width/height.                                                                                                                                                                  |
| `ui/Spinner.svelte`          | 16px spinner, `aria-hidden`.                                                                                                                                                                            |
| `ui/SegmentedControl.svelte` | Accessible radio group used by the quarter picker.                                                                                                                                                      |
| `PeriodPicker.svelte`        | Step 1.                                                                                                                                                                                                 |
| `InvoiceTable.svelte`        | Step 2 table with sort and filter.                                                                                                                                                                      |
| `ExportPanel.svelte`         | Step 3.                                                                                                                                                                                                 |

After the split, [+page.svelte](../src/routes/+page.svelte) should mostly read period from the URL, own the load/export state, and compose the three steps.

### Formatting (`#lib/format.ts`)

One module, unit-tested, used everywhere instead of `toFixed` and `slice(0, 10)`:

- `formatMoney(amount, currency = 'EUR')` → `14 640,00 €` via `Intl.NumberFormat(NUMBER_LOCALE, { style: 'currency', currency })`.
- `formatNumber(n, { maxDecimals })` for tm.
- `formatDate('2026-07-03T00:00:00')` → `3 Jul 2026`; `formatDateRange(from, to)` → `1 Jul – 30 Sep 2026`, collapsing the shared year.
- Two constants at the top of the module: `NUMBER_LOCALE = 'et-EE'` for numbers and money (space thousands separator, comma decimals, which Estonian users expect) and `DATE_LOCALE = 'en-GB'` for dates, so month names match the English UI.
- The rounded values from the export are integers and are shown without decimals.

### Friendly errors

Add a `friendlyError(status, message)` helper used by the API routes' callers on the client. It maps:

- network failure → "Couldn't reach the app server. Check that it's running."
- 502 → "Merit didn't respond as expected. Try again in a moment."
- 400 → the server message as-is (those are already human-written).
- anything else → "Something went wrong."

The raw message is always kept for the "Technical details" disclosure. On the server, truncate Merit error text to ~500 characters before putting it in the error body.

## Accessibility

- Every control has a visible label or `aria-label`; the quarter control is a proper radio group with arrow-key navigation.
- Focus rings: `focus-visible:ring-2 ring-accent ring-offset-2` on all interactive elements.
- Loading and result changes are announced: step 2 and step 3 each have an `aria-live="polite"` status region ("Loaded 42 invoices", "XML ready: 40 transactions, 2 skipped").
- Colour is never the only signal: badges have text, warning icons have hidden text.
- Contrast ≥ 4.5:1 for text, including muted text on the canvas.
- The page is usable at 360 px wide: tiles wrap, the table scrolls horizontally inside its card, the period control stays on one line or wraps cleanly.

## Implementation plan

Do these in order; each phase leaves the app working.

1. **Foundation**: tokens and font in `layout.css` / `+layout.svelte`; `@lucide/svelte` and `@fontsource-variable/inter`; app shell with `+layout.server.ts`; navigation progress bar; `+error.svelte`; `ui/` components; `format.ts`, `period.ts`, `motion.ts` with unit tests.
2. **Period and list**: URL-driven period with last-completed-quarter default; `PeriodPicker`; client cache and abortable fetch; `InvoiceTable` with summary, search, sort, list warnings; skeleton, empty and error states. Remove the `Snapshot`.
3. **Export step**: `ExportPanel` with all states listed above, moved to the end of the page; declarant status from the layout; quarter quick-fix buttons; totals tiles; skipped callout; XML preview and copy; download feedback.
4. **Details page**: curated header, tiles, lines with `metsamat` highlight, payments, export check, raw fields disclosure, smart back link.
5. **Polish pass**: reduced motion, aria-live messages, keyboard walk-through, 360 px check, copy review of every message.

## Acceptance criteria

- [ ] Opening `/` with no query selects the last completed quarter and starts loading without any click.
- [ ] Selecting a quarter updates the URL and loads that quarter; back/forward moves between previously selected periods, and cached periods show instantly.
- [ ] A custom range applies only via Apply, and a custom range equal to a quarter selects that quarter.
- [ ] A slow response for an old period never replaces the list of the current one.
- [ ] Step order on the page is Period → Invoices → Export; the export is always at the end.
- [ ] The list shows a summary strip, at most 6 columns, sortable headers, a working search, and flags invoices without a registry code or in a non-EUR currency.
- [ ] Loading shows skeletons with no layout shift; refreshing keeps rows visible; empty and error states match this spec.
- [ ] Without `DECLARANT_CODE`, step 3 explains the setup and the shell shows a warning badge; no request is made.
- [ ] A multi-quarter range shows one-click quarter buttons; a partial or in-progress quarter shows its warning.
- [ ] After preparing, totals tiles, skipped invoices with links, the transactions table, the XML preview with copy, and the download button are shown; downloading saves the same file as today.
- [ ] Merit errors never show raw text outside a collapsed "Technical details".
- [ ] Opening an invoice shows the top progress bar; the details page shows the curated view, highlights `metsamat` lines, and keeps all raw fields in a collapsed section.
- [ ] The details back link returns to the same period, keeping the list's scroll position when coming from the list.
- [ ] `npm run check`, `npm run lint` and `npm test` pass; `format.ts`, `period.ts`, `listWarnings` and `checkInvoice` have unit tests.
- [ ] Manual check at 360 px, 768 px and 1280 px wide, keyboard-only, and with reduced motion enabled.
