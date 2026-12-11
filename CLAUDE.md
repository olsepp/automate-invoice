# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-user SvelteKit 3 / Svelte 5 (runes) app that lists forest-material (`metsamat`) sales invoices from the Merit Aktiva API for a period and builds the quarterly e-MTA forest transactions notice (metsatehingute teatis) XML from them. The user is a bookkeeper, not a developer: they fix data in Merit, and this app only reads it.

## Commands

Scripts live in `package.json`. The ones you'll need:

- `npm test`: all unit tests, once. A single file: `npx vitest run src/lib/emta.spec.ts`; one test: add `-t "<name>"`.
- `npm run check`: svelte-check type-check. `npm run lint`: prettier + eslint (type-checked rules).
- **Windows gotcha:** vitest fails every suite with `Cannot read properties of undefined (reading 'config')` when the cwd has a lower-case drive letter (`c:\…`, how VS Code opens the folder). Run tests from `C:\Users\olive\dev\svelte\automate-invoice` (e.g. `Set-Location 'C:\…'; npx vitest run`).

## Environment

Env vars are declared and validated in [src/env.ts](src/env.ts) with `defineEnvVars` and imported from `$app/env/private` (server only). Validation runs at build time too, so `npm run build` fails without the required `AUTH_*` values; for a local build, set test values in the shell. Keep `src/env.ts` free of `#lib` imports.

Deployed on Railway with `adapter-node`; see README.md → Deploying for the proxy variables (`ORIGIN`, `ADDRESS_HEADER`).

## Architecture

Data flow: the browser calls the app's own API routes, which call Merit server-side; Merit credentials never reach the client.

- Login: [src/hooks.server.ts](src/hooks.server.ts) guards every route except `/login` (pages redirect there, `/api/*` answers 401) and sets `locals.loggedIn`. There is one user, configured by `AUTH_USERNAME` / `AUTH_PASSWORD`; the session is a stateless HMAC-signed cookie, and the failed-login limit is in memory, both in [src/lib/server/auth.ts](src/lib/server/auth.ts). A new public route must be added to `PUBLIC_ROUTES` in the hook. The root layout's server load is shared with the login page, so it returns data only when logged in.

- [src/lib/server/merit.ts](src/lib/server/merit.ts): the Merit client. Requests are HMAC-signed over the exact body string. Merit quirks are handled here and documented inline: periods are split into 3-month chunks; the invoice list can't filter by item, so IDs come from the item-filtered sales report (`getsalesrep`) and the invoice data from `getinvoices`; `ItemFilter` must be an array; a 200 can carry a non-JSON body; an unknown invoice id answers 400.
- The item (Merit `ArticleCode`) is chosen in a dropdown filled from Merit's item list ([src/routes/api/items/+server.ts](src/routes/api/items/+server.ts), v1 `getitems`) and lives in the URL as `?item=`, defaulting to `metsamat` ([src/lib/item.ts](src/lib/item.ts)); list links, the API routes and the details page pass it along.
- [src/routes/api/invoices/+server.ts](src/routes/api/invoices/+server.ts) → invoice list for `from`/`to` and `item`. [src/routes/api/export/emta/+server.ts](src/routes/api/export/emta/+server.ts) → fetches each invoice's details and returns `buildExport(...)`: XML, rows, skipped invoices and totals. The range must lie in one calendar quarter. Merit failures become 502.
- [src/lib/emta.ts](src/lib/emta.ts): pure export logic (invoice → `MMMTehing`, skip reasons, XML serialization). Amounts are summed as fixed-point `bigint` and rounded half-up to whole numbers, as the schema requires. Only section `MMM` is filled; `MMO`, `ROM`, `ROO` are always written empty. Element order is hand-written to match the XSD sequence. Skip reasons are shared with the list's early warnings (`listWarnings`) and the details page (`checkInvoice`) so all three agree.
- [src/routes/+page.svelte](src/routes/+page.svelte): the main flow (pick period → review invoices → export). The period lives in the URL (`?from=&to=`), defaulting to the last completed quarter ([src/lib/period.ts](src/lib/period.ts)). Lists are cached in memory per period ([src/lib/invoice-cache.ts](src/lib/invoice-cache.ts)) and fetched with abortable requests via [src/lib/api.ts](src/lib/api.ts), which turns failures into `FriendlyError`s.
- `src/lib/components/ui/` holds the generic UI primitives; the other components are app-specific.

## Conventions

- Import from `src/lib` with the `#lib/…` subpath import (package.json `imports`), including the `.ts` extension: `import { x } from '#lib/emta.ts'`.
- All user-facing text, skip reasons and API error messages are in **Estonian**; code, comments and docs are in English. Numbers and dates use the `et-EE` locale via [src/lib/format.ts](src/lib/format.ts). (The spec in `specs/` predates the translation and still says English.)
- Tests never touch the network: [src/test-setup.ts](src/test-setup.ts) replaces `fetch` with a function that throws, so build Merit data in memory. Vitest also requires at least one assertion per test (`requireAssertions`).
- Export tests validate generated XML against the committed XSD with `xmllint-wasm`.

## Reference material

- [docs/emta-forest-transactions-xml-export.md](docs/emta-forest-transactions-xml-export.md): the e-MTA file rules and field mapping. Read it before changing the export.
- [resources/emta/](resources/emta/): the official XSD (named `.xml`) and EMTA's filling guide (PDF, Estonian). The XSD is the source of truth for element names, order and limits; note the schema's own spelling `Ostja_rikk`.
- [specs/](specs/): feature specs that earlier work was built from.
