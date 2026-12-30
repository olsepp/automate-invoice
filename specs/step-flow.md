# Spec: Step-by-step flow

## Goal

The main page shows three numbered cards (Periood, Arved, e-MTA eksport), but all three are open at once, and the export card alone holds the button, progress, totals, skipped invoices, rows table, XML viewer and download. It reads as one long page instead of a sequence.

This spec turns the page into an **accordion of three steps**. Only the current step is open; finished steps shrink to a one-line summary with a "Muuda" link. The user always sees where they are, what they chose, and the one thing to do next.

1. **Periood**: pick a quarter.
2. **Arved**: review the quarter's metsamat invoices and fix problems in Merit.
3. **Fail**: the generated XML: result, totals, skipped invoices, download.

Making the file is not a step of its own. The user only waits during it, so it is shown as a locked progress state between steps 2 and 3.

## Non-goals

- No changes to the export logic in [src/lib/emta.ts](../src/lib/emta.ts) or the Merit client in [src/lib/server/merit.ts](../src/lib/server/merit.ts).
- No real per-invoice progress ("12 / 42"). That needs streaming from `/api/export/emta` and is a possible follow-up.
- No changes to the invoice details page beyond its back link.

## Decisions

| Decision               | Choice                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| Layout                 | Accordion: one open step, finished steps collapsed to a summary.                                       |
| Step in the URL        | Yes, `?from=…&to=…&step=…`, so Back, refresh and returning from invoice details keep the step.         |
| Custom date ranges     | Removed. Only whole calendar quarters.                                                                 |
| Current quarter        | Stays selectable, with the existing "pole veel lõppenud" warning.                                      |
| Future quarters        | Disabled, as today.                                                                                    |
| Loading invoices       | Visible loading state; "Jätka" and "Värskenda" disabled; picking another quarter cancels and restarts. |
| Making the file        | Everything locked except **Katkesta**.                                                                 |
| Background list reload | Removed: the list is no longer reloaded after the file is made.                                        |

## Steps

### Accordion behaviour

Each step is a `Step` card in one of three states (the component already has them):

- **current**: open, with its content and its forward action.
- **done**: collapsed to the header row plus a one-line summary and a **Muuda** link that reopens it.
- **locked**: collapsed, muted, no content. Steps after the current one.

Opening an earlier step with "Muuda" makes it current and later steps locked. Later steps keep their data until something they depend on changes (see Invalidation), so reopening step 1 and pressing "Jätka" without changing the quarter goes straight back to step 2 with no reload.

On every step change, focus moves to the new current step's heading (`tabindex="-1"`, as `#period` and `#export` do today) and the page scrolls it into view. Open and close use `slide`, with the duration through `motion()` so reduced motion is respected.

### Step 1: Periood

Content: the quarter picker (year stepper + Q1–Q4 segmented control), without the custom range panel.

- If the selected quarter is the current one, show the existing warning callout: "{kvartal} pole veel lõppenud. Pärast tänast tehtud müügid sellesse faili ei jõua."
- Forward action: **Jätka** (primary). Goes to step 2.
- Default: the last completed quarter, already selected, so the usual visit is one click.

Collapsed summary: `III kv 2026`.

### Step 2: Arved

Content: what the "Arved" card shows today (summary stats, invoice table with per-row warnings, empty state), plus:

- A warning callout above the table when any invoice has `listWarnings`: "{n} arvet jäetakse failist välja. Paranda need Meritis ja värskenda." The rows themselves keep their badges.
- **Värskenda** in the header, as today.
- Forward action: **Koosta XML-fail** (primary). When there are warnings it is still enabled; the callout already says what happens.
- When the quarter has no metsamat invoices: the empty state, and instead of "Koosta XML-fail" a **Vali teine kvartal** button that reopens step 1.
- When `DECLARANT_CODE` is missing: the existing "Eksport pole veel seadistatud" callout in place of the forward action.

Collapsed summary: `42 arvet · 2 hoiatust` (the warnings part only when there are some).

### Making the file (between steps 2 and 3)

After "Koosta XML-fail", step 2 stays open but its content is replaced by a progress view:

- Indeterminate progress bar and "Koostan XML-faili, kontrollin {n} arvet Meritist…".
- After 10 seconds, an extra line: "See võib võtta kuni minuti."
- One button: **Katkesta**. It aborts the request and returns to step 2's normal content. Nothing is lost.

On success, step 3 opens. On failure, step 2 shows the error callout with **Proovi uuesti** above its normal content.

### Step 3: Fail

Content, in this order:

1. Result line: "Valmis: 40 tehingut" or "40 tehingut, 2 arvet välja jäetud".
2. Totals: rows, tm, € with VAT, VAT (rounded, with the exact Merit value underneath), as today.
3. Skipped invoices callout with links to their details and **Koosta uuesti**, as today.
4. "Enne üleslaadimist" reminder.
5. Actions: **Laadi alla {filename}** (primary), **Koosta uuesti**, **Uus kvartal** (reopens step 1).
6. Collapsed below: "Tehingud failis" table and "Vaata XML-i" (table/raw toggle, copy), as today.

Step 3 has no collapsed state; it is the last step.

## URL

`/?from=2026-07-01&to=2026-09-30&step=arved`

- `from`/`to` stay as they are, so the API routes and `periodSearch` keep working. A pair that is not exactly one quarter is corrected to the default period, as invalid pairs are today.
- `step` is `periood`, `arved` or `fail`. Missing or unknown means `periood`.
- Moving forward uses `goto` (a new history entry), so the browser's Back button goes back one step. "Muuda" also uses `goto`.
- `step=fail` with no file for the period in the memory cache (e.g. after a page refresh) is corrected to `step=arved` with `replaceState`. The file is never made without a click, because it fetches every invoice from Merit.
- `step=arved` loads the list for the period, as opening the page does today.
- The invoice details page's back link carries `step` along, so returning from a skipped invoice lands on step 3, and from the list on step 2.

## Loading and locking

| State                          | What shows                                                   | Locked                                                   | Still allowed                               |
| ------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------- |
| Loading the list (first time)  | Skeleton stats and rows, "Laen III kv 2026 arveid Meritist…" | Koosta XML-fail, Värskenda                               | Muuda on step 1 (cancels the load)          |
| Reloading the list (Värskenda) | Progress bar at the top of the card, current rows dimmed     | Koosta XML-fail, Värskenda                               | Muuda on step 1                             |
| Making the file                | Progress view (above)                                        | Every button and Muuda link, the invoice links in step 2 | Katkesta; browser Back (cancels, no dialog) |

Rules:

- Locked controls stay visible and disabled, so the layout does not jump when loading ends.
- A loading indicator appears only after 300 ms, so cached and fast loads don't flash.
- Every loading state has a polite live-region message (`role="status"`), as today.
- Leaving the page or pressing Back during either load aborts the request. No "Kas oled kindel?" dialog: both loads only read from Merit.

## Invalidation

- **New quarter** (in step 1): drops the made file and the step-2 view state; step 2 loads the new list (or uses the cache).
- **Värskenda** in step 2: also drops a made file for that period, since it may no longer match.
- **Koosta uuesti** in step 3: makes the file again in place, with the same locked progress view.
- The made file is kept in a memory cache per period (like [src/lib/invoice-cache.ts](../src/lib/invoice-cache.ts)), so returning from invoice details to `step=fail` shows it without a new request.

## Code changes

- [src/routes/+page.svelte](../src/routes/+page.svelte): step state from the URL, accordion wiring, locking, no list reload after export.
- [src/lib/components/ui/Step.svelte](../src/lib/components/ui/Step.svelte): collapsed rendering for `done` (summary snippet + Muuda) and `locked`; a `disabled` flag for Muuda while locked.
- [src/lib/components/PeriodPicker.svelte](../src/lib/components/PeriodPicker.svelte): remove the custom range panel.
- [src/lib/components/ExportPanel.svelte](../src/lib/components/ExportPanel.svelte): split into the progress view and the step-3 result; drop the multi-quarter and part-quarter callouts.
- [src/lib/period.ts](../src/lib/period.ts): `parsePeriod` accepts only exact quarters; add step parsing; remove helpers left unused (`quartersTouched`, `isLongPeriod`, …) with their tests.
- New `src/lib/export-cache.ts`: made files per period.
- [src/routes/api/export/emta/+server.ts](../src/routes/api/export/emta/+server.ts): require an exact quarter (`exactQuarter`), message "Periood peab olema täpselt üks kalendrikvartal."
- [src/routes/invoices/[id]/+page.svelte](../src/routes/invoices/[id]/+page.svelte): back link keeps `step`.

## Testing

- Unit tests for the new pure parts: `parsePeriod` with non-quarter ranges, step parsing and its fallback, the export cache.
- The export API route has no tests today; the exact-quarter check goes through `exactQuarter`, which `period.spec.ts` already covers.
- Manual pass in the browser: first visit, Back through all steps, refresh on each step, cancel during both loads, return from invoice details on steps 2 and 3, a quarter with no invoices, a missing `DECLARANT_CODE`.
