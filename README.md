# Automate Invoice

A small SvelteKit app that fetches invoices from the [Merit Aktiva API](https://api.merit.ee/), loads the details of each invoice, and builds the quarterly e-MTA forest transactions XML file from them.

## Setup

```sh
npm install
cp .env.example .env   # then fill it in, see below
npm run dev
```

The variables are described in [.env.example](.env.example) and validated in [src/env.ts](src/env.ts). The app refuses to start (and to build) until the required ones are set:

- `API_ID`, `API_KEY`: Merit Aktiva API credentials (Settings → API settings).
- `AUTH_USERNAME`, `AUTH_PASSWORD`: the login for the app's one user. Use a long, random password (at least 12 characters).
- `AUTH_SECRET`: at least 32 random characters that sign the login cookie. Generate one with `node -e "console.log(crypto.randomBytes(32).toString('base64url'))"`. Changing it, or the password, logs everyone out.
- `DECLARANT_CODE` (optional): our registry code, needed only for the XML export.

## Scripts

- `npm run dev`: start the dev server
- `npm run build` / `npm start`: build and run the production server (Node)
- `npm run check`: type-check
- `npm run lint` / `npm run format`: lint / format
- `npm test`: run unit tests

## Deploying (Railway)

The app runs as a Node server ([adapter-node](https://svelte.dev/docs/kit/adapter-node)). [railway.json](railway.json) sets the build and start commands and a health check on `/login`.

1. Create a Railway project from this GitHub repo.
2. In the service's **Variables**, add every variable from `.env.example`, plus these for Railway's proxy:
   - `ORIGIN`: the app's public URL, e.g. `https://automate-invoice.up.railway.app`. Without it, form submissions such as the login are rejected as cross-site (403).
   - `ADDRESS_HEADER=X-Forwarded-For`: so the app sees each visitor's address. The failed-login limit counts per address; without this every visitor looks like the proxy, and a few wrong passwords lock everyone out.
3. Under **Settings → Networking**, generate a domain (or add your own), then set `ORIGIN` to match.

Railway serves the app over HTTPS, which the login needs: the session cookie is only sent over HTTPS outside development.
