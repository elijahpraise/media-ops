# Media Ops Admin

Next.js admin UI (on Cloudflare via OpenNext) for managing tenants of `media-ops-worker`.
Reads and writes the same `TENANTS` KV namespace the worker signs uploads from. The API secret is write-only:
it is never sent to the browser.

## Develop
```bash
npm install
npm run dev      # local KV is simulated by wrangler (empty at first)
npm run preview  # build + run in the Workers runtime
```

## Auth
The app fails closed: with nothing configured every request errors (except under `next dev`).
1. **Password login (default).** Set two **secrets** on the Worker (Settings → Variables and Secrets, type *Secret*, or `wrangler secret put`):
   - `ADMIN_PASSWORD` — the login password (use a long one)
   - `SESSION_SECRET` — a random string, e.g. `openssl rand -hex 32`. Rotating it signs everyone out.
   - `ADMIN_EMAILS` *(optional)* — comma-separated allow-list. When set, the login form asks for an email too, only those addresses can sign in, and sign-ins are logged with the email.

Sessions last 12 hours. After 5 failed attempts from one IP, sign-in is locked for 15 minutes (best-effort: the counter lives in the Workers Cache API, per data centre).
2. **Cloudflare Access (optional).** If `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` are set in `wrangler.jsonc`, Access is used instead.

For stronger brute-force protection add a Cloudflare rate-limiting rule on `/login` (needs a custom domain).

## Deploy
Set `WORKER_URL` in `wrangler.jsonc`, add the secrets above, then `npm run deploy` (or let Workers Builds do it). Full walkthrough: [`../../CLOUDFLARE_SETUP.md`](../../CLOUDFLARE_SETUP.md).

After changing bindings or vars in `wrangler.jsonc`, run `npm run cf-typegen` to refresh `worker-configuration.d.ts`.

## Keep in sync
`StoredTenant` in `lib/tenants.ts` mirrors `TenantData` in the worker's `src/types.ts`.
