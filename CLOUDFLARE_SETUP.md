# Cloudflare setup guide

How to connect and deploy Media Ops on Cloudflare. You will end up with:

| Piece | Name | Purpose | Public? |
| --- | --- | --- | --- |
| Signing API | `media-ops-worker` | `POST /api/sign`, `POST /api/delete` — called by your apps | Yes (guarded by per-tenant token validation) |
| Admin UI | `media-ops-admin` | Next.js app to add/edit/delete tenants | Behind a login (password or Cloudflare Access) |
| KV namespace | `TENANTS` | Stores tenant credentials, keyed by company ID | No — bound to both Workers |

```
 your app ──POST /api/sign──► media-ops-worker ──reads──► KV: TENANTS ◄──reads/writes── media-ops-admin ◄── operator
                                    │
                                    └── GET <tenant backendUrl> (forwards Authorization header, needs 200)
 your app ──────────upload (signed)──────────► Cloudinary
```

Both Workers must be bound to the **same** KV namespace. Everything below is done once, in this order.

---

## 0. Prerequisites

- A Cloudflare account (the free plan is enough; Workers, KV and Workers Builds all have free tiers).
- Node.js 22+ and npm.
- A Cloudinary account (cloud name, API key, API secret per tenant).
- The repo pushed to GitHub/GitLab (only needed for Git-based deploys, section 7).

```bash
npm install
npx wrangler login      # opens a browser; authorizes the CLI against your account
npx wrangler whoami     # confirm the right account
```

If you belong to several accounts, add `"account_id": "<id>"` to both `wrangler.jsonc` files or export `CLOUDFLARE_ACCOUNT_ID`.

---

## 1. Create the KV namespace

```bash
npx wrangler kv namespace create TENANTS
```

Copy the `id` from the output (a 32-character hex string). You can also create it in the dashboard: **Storage & Databases → KV → Create**.

Paste it into **both** files, replacing `PLACEHOLDER_KV_ID`:

- `apps/worker/wrangler.jsonc`
- `apps/admin/wrangler.jsonc`

```jsonc
"kv_namespaces": [{ "binding": "TENANTS", "id": "<your-namespace-id>" }]
```

The binding name must stay `TENANTS` — the code reads `env.TENANTS`. The namespace ID is not a secret, so it is fine to commit.

---

## 2. Deploy the signing worker

```bash
npm run deploy:worker
```

Wrangler prints the URL, for example `https://media-ops-worker.<your-subdomain>.workers.dev`. **Note it down** — the admin needs it in step 3.

Optional configuration, in `apps/worker/wrangler.jsonc`:

```jsonc
"vars": { "ALLOWED_ORIGINS": "https://app.example.com,https://staging.example.com" }
```

- `ALLOWED_ORIGINS` is a comma-separated CORS allow-list for `/api/*`. Empty or `*` allows any origin. Disallowed browser origins get `Access-Control-Allow-Origin: null`.
- CORS only affects browsers. Server-to-server callers are not restricted by it; real protection is the token validation against each tenant's `backendUrl`.
- Redeploy after changing vars.

Check it is alive:

```bash
curl https://media-ops-worker.<your-subdomain>.workers.dev/health
# {"ok":true}
```

---

## 3. Configure and deploy the admin (Next.js)

### 3.1 Point it at the worker

In `apps/admin/wrangler.jsonc` set:

```jsonc
"vars": {
  "WORKER_URL": "https://media-ops-worker.<your-subdomain>.workers.dev",
  "CF_ACCESS_TEAM_DOMAIN": "",   // leave empty to use password login
  "CF_ACCESS_AUD": ""
}
```

`WORKER_URL` is only used to render the correct URLs in the in-app Developer Guide; the admin never calls the worker.

Then refresh the generated types if you changed bindings/vars:

```bash
npm run cf-typegen -w media-ops-admin
```

### 3.2 Deploy

```bash
npm run deploy:admin
```

This runs `opennextjs-cloudflare build` (a Next.js build converted for Workers) and uploads `.open-next/worker.js` plus static assets. The first deploy creates the `media-ops-admin` Worker and prints its URL.

To try the production build locally in the Workers runtime first: `npm run preview -w media-ops-admin`.

### 3.3 Set the login secrets

The admin **fails closed**: until auth is configured every page errors with "Authentication is not configured". Set two secrets (run from `apps/admin`, after the first deploy):

```bash
cd apps/admin
npx wrangler secret put ADMIN_PASSWORD     # a long, unique password
openssl rand -hex 32                       # generate a value, then:
npx wrangler secret put SESSION_SECRET
```

Optionally restrict sign-in to named people (login then asks for email + password):

```bash
npx wrangler secret put ADMIN_EMAILS       # e.g. you@example.com,ops@example.com
```

Or in the dashboard: **Workers & Pages → media-ops-admin → Settings → Variables and Secrets → Add** (type **Secret**).

Notes:
- Secrets take effect immediately; no redeploy needed.
- Rotating `SESSION_SECRET` signs everyone out. Sessions last 12 hours.
- After 5 failed attempts from one IP, sign-in locks for 15 minutes (best effort, per data centre).
- Do **not** put secrets in `wrangler.jsonc`.

Open the admin URL, sign in, and you should see the empty "Add your first tenant" screen.

---

## 4. (Optional) Use Cloudflare Access instead of a password

Access puts SSO/one-time-PIN in front of the admin before it ever reaches your code, and the app verifies the signed JWT itself.

1. **Zero Trust** (one.dash.cloudflare.com) → **Access → Applications → Add an application → Self-hosted**.
2. Application domain: the admin hostname (e.g. `media-ops-admin.<your-subdomain>.workers.dev`, or your custom domain). On workers.dev you can also toggle **Settings → Domains & Routes → Cloudflare Access** on the Worker, which creates the application for you.
3. Add a policy: **Allow**, include the emails/groups of your operators.
4. Open the application's settings and copy the **Application Audience (AUD) tag**.
5. Your **team domain** is `<team-name>.cloudflareaccess.com` (Zero Trust → Settings → Custom pages / General).
6. Set in `apps/admin/wrangler.jsonc` and redeploy:

```jsonc
"CF_ACCESS_TEAM_DOMAIN": "your-team.cloudflareaccess.com",   // no https://
"CF_ACCESS_AUD": "<aud tag>"
```

When both are set, Access replaces the password login (the `ADMIN_PASSWORD` secret is then unused).

**Do not put the signing worker behind Access** — your apps call it directly. Only the admin hostname should be protected.

---

## 5. Add a tenant and test end to end

1. In the admin, click **Add tenant**. Fill in:
   - **Company ID** — generated UUID (this is what your apps send as `company_id`).
   - **Cloud name / API key / API secret** — Cloudinary console → Settings → API Keys.
   - **Backend validation URL** — an `https://` endpoint of *your* backend that returns `200` for a valid user token (it receives the caller's `Authorization` header via `GET`). For a throwaway smoke test, `https://httpbin.org/status/200` always returns 200.
2. Click **Test credentials**, then **Create tenant**. The API secret is write-only and never sent back to the browser.
3. Wait up to ~60 seconds (KV is eventually consistent across the edge), then:

```bash
curl -X POST https://media-ops-worker.<your-subdomain>.workers.dev/api/sign \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer any-token" \
  -d '{"company_id":"<company-id>","folder":"uploads"}'
```

Expected: `{"signature":"…","timestamp":…,"api_key":"…","cloud_name":"…"}`.

Common results:

| Response | Meaning |
| --- | --- |
| `400 Missing company_id parameter` | Body lacks `company_id` |
| `400 Missing Authorization header` | No `Authorization` header sent |
| `404 Company metadata not found` | Wrong ID, tenant not saved yet, or the two Workers use different KV namespaces |
| `401 token validation failed` | The tenant's `backendUrl` did not return 200 (or timed out after 5 s) |

Your app then uploads directly to `https://api.cloudinary.com/v1_1/<cloud_name>/auto/upload` with the returned `signature`, `timestamp`, `api_key` and the same parameters it asked to sign. The in-app **Developer guide** page has copy-ready snippets.

Live logs while testing: `npx wrangler tail media-ops-worker` (the worker logs `[SIGN]`, `[DELETE]`, `[AUTH]` lines; `wrangler tail media-ops-admin` shows `[ADMIN]` and `[AUTH]` lines).

---

## 6. Custom domains (recommended for production)

For each Worker: **Workers & Pages → \<worker\> → Settings → Domains & Routes → Add → Custom domain**. The domain must be on a zone in your Cloudflare account. Example:

- `signing.example.com` → `media-ops-worker`
- `media-admin.example.com` → `media-ops-admin`

After this, update `WORKER_URL`, `ALLOWED_ORIGINS`, and the Access application domain (if used) and redeploy. A custom domain also lets you add a **WAF rate-limiting rule** on `POST /login` for the admin and on `/api/*` for the worker (the app has no built-in rate limit on the API).

---

## 7. Automatic deploys from Git

Choose **one** of the two options.

### Option A — GitHub Actions (included)

`.github/workflows/ci-cd.yml` runs typecheck, tests, lint and the admin build on every push/PR, and deploys both Workers on pushes to `main`.

Add repository secrets (**Settings → Secrets and variables → Actions**):

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Create at **My Profile → API Tokens → Create Token → "Edit Cloudflare Workers"** template. Make sure it also has **Workers KV Storage: Edit** and covers your account. |
| `CLOUDFLARE_ACCOUNT_ID` | Dashboard → Workers & Pages → right sidebar (or `npx wrangler whoami`) |

Runtime secrets (`ADMIN_PASSWORD`, `SESSION_SECRET`, …) are *not* touched by deploys; set them once (section 3.3).

### Option B — Workers Builds (Cloudflare's Git integration)

Create one project per Worker: **Workers & Pages → Create → Import a repository**.

| | `media-ops-worker` | `media-ops-admin` |
| --- | --- | --- |
| Root directory | `apps/worker` | `apps/admin` |
| Build command | *(empty)* | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler deploy` | `npx opennextjs-cloudflare deploy` |

- The project name in Cloudflare **must equal** the `name` in that app's `wrangler.jsonc` (`media-ops-worker`, `media-ops-admin`), otherwise the build fails.
- Because this is an npm workspaces repo, the lockfile lives at the repo root; Workers Builds installs dependencies from there. If installs fail, set the root directory to `/` and use `npm ci && npm run build:admin` as the build and `npm run deploy:admin` as the deploy command (and `npm run deploy:worker` for the worker).
- If you use Option B, delete the `deploy-worker` and `deploy-admin` jobs from the workflow (keep `ci`).
- Dashboard-defined plain variables are overwritten by `wrangler.jsonc` on every deploy. Keep non-secret vars in the file; keep secrets only in Secrets.

---

## 8. Production checklist

- [ ] `PLACEHOLDER_KV_ID` replaced in **both** `wrangler.jsonc` files with the same ID
- [ ] Worker deployed and `/health` returns `{"ok":true}`
- [ ] `WORKER_URL` set to the worker's real URL
- [ ] `ADMIN_PASSWORD` + `SESSION_SECRET` set (or Cloudflare Access configured)
- [ ] `ALLOWED_ORIGINS` limited to your frontends
- [ ] Every tenant's `backendUrl` is HTTPS and returns 200 only for valid tokens
- [ ] Custom domains + WAF rate limiting on `/login` and `/api/*`
- [ ] API token for CI is scoped to this account only
- [ ] `npm audit` reviewed (`npm install` reported advisories in transitive dev dependencies)

---

## 9. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Deploy fails: `KV namespace 'PLACEHOLDER_KV_ID' is not valid` | Step 1 not done for that app's `wrangler.jsonc` |
| Admin shows "Authentication is not configured" | `ADMIN_PASSWORD` / `SESSION_SECRET` secrets missing (or Access vars not both set) |
| Admin redirects to `/login` in a loop | `SESSION_SECRET` changed, or cookies blocked; clear cookies and sign in again |
| Admin works but tenants never reach the worker (`404`) | The two `wrangler.jsonc` files point at different KV IDs |
| Edited tenant still behaves the old way | KV propagation delay (up to ~60 s) |
| Browser upload/sign call blocked by CORS | Add the exact origin (scheme + host + port) to `ALLOWED_ORIGINS` and redeploy the worker |
| `401 Unauthorized: token validation failed` | The `backendUrl` returned non-200, is unreachable, or took longer than 5 s. Test it with `curl -H "Authorization: <same header>" <backendUrl>` |
| Blank page / theme script error in browser after deploy | Keep `"keep_names": false` in `apps/admin/wrangler.jsonc` (esbuild's `__name` helper breaks the inline theme script) |
| Admin build fails with Node/OpenNext errors | Use Node 22+, keep `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]` and a recent `compatibility_date` |
| Type errors on `env.TENANTS` / `WORKER_URL` in admin | Run `npm run cf-typegen -w media-ops-admin` |
| Local admin does not show worker's local tenants | Expected: each `dev` server has its own simulated KV. Test against the deployed Workers, or run `wrangler dev --remote` |

---

## Reference: environment & bindings

**`media-ops-worker`**

| Name | Kind | Required | Notes |
| --- | --- | --- | --- |
| `TENANTS` | KV binding | Yes | Same namespace as admin |
| `ALLOWED_ORIGINS` | Var | No | CORS allow-list, comma-separated |

**`media-ops-admin`**

| Name | Kind | Required | Notes |
| --- | --- | --- | --- |
| `TENANTS` | KV binding | Yes | Same namespace as worker |
| `ASSETS` | Assets binding | Yes | Static files from `.open-next/assets` |
| `WORKER_URL` | Var | Yes | Shown in the Developer guide |
| `ADMIN_PASSWORD` | Secret | Yes unless Access | Login password |
| `SESSION_SECRET` | Secret | Yes unless Access | HMAC key for session cookies |
| `ADMIN_EMAILS` | Secret | No | Sign-in allow-list |
| `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` | Vars | No | Both set → use Cloudflare Access |

**Tenant record** (KV key = company ID, value = JSON): `{ cloudName, apiKey, apiSecret, backendUrl, lastCheck? }`.

> The API secret is stored as plain JSON in KV (Cloudflare encrypts KV at rest). If you need per-tenant encryption or audit logs, add them before storing high-value credentials.
