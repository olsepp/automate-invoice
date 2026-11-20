# Automate Invoice

A small SvelteKit app that fetches invoices from the [Merit Aktiva API](https://api.merit.ee/), loads the details of each invoice, and combines them into a single XML file.

## Setup

```sh
npm install
cp .env.example .env   # then fill in MERIT_API_ID and MERIT_API_KEY
npm run dev
```

## Scripts

- `npm run dev`: start the dev server
- `npm run build` / `npm run preview`: build and preview a production build
- `npm run check`: type-check
- `npm run lint` / `npm run format`: lint / format
- `npm test`: run unit tests
