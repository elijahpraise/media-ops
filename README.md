# Media Ops

Monorepo for a multi-tenant Cloudinary signing service and its admin UI.

| Path | What | Runs on |
| --- | --- | --- |
| [`apps/worker`](apps/worker) | Signing/delete API (`/api/sign`, `/api/delete`) | Cloudflare Workers (Hono) |
| [`apps/admin`](apps/admin) | Admin UI for managing tenants (Next.js + shadcn/ui) | Cloudflare Workers (OpenNext) |

Both apps share the `TENANTS` KV namespace. `StoredTenant` in `apps/admin/lib/tenants.ts` mirrors `TenantData` in `apps/worker/src/types.ts` — change them together.

**Setting up on Cloudflare? Follow [`CLOUDFLARE_SETUP.md`](CLOUDFLARE_SETUP.md).**

## Getting started
```bash
npm install            # installs every workspace
npm run dev:worker     # wrangler dev  (http://localhost:8787)
npm run dev:admin      # next dev      (http://localhost:3000, open without login in dev)
npm run typecheck && npm test && npm run lint
```
Local KV is simulated and separate for each app, so tenants added in the local admin are not visible to the local worker. To test end to end locally, deploy, or use `wrangler dev --remote`.

## Deploy
See [`CLOUDFLARE_SETUP.md`](CLOUDFLARE_SETUP.md). In short: create the KV namespace, put its ID in both `wrangler.jsonc` files, deploy the worker, set `WORKER_URL` and the admin secrets, deploy the admin.
