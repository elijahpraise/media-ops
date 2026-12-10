# Media Ops Worker

A **multi-tenant Cloudinary credential manager and signing proxy**, running on Cloudflare Workers.

Clients request upload signatures scoped to a tenant (company), then upload files directly to Cloudinary — files never pass through the worker.

## How it works

```
┌─────────────┐   POST /api/sign            ┌──────────────────┐
│  Frontend   │ ──────────────────────────►  │  Cloudflare      │
│  (React,    │   { company_id, folder, }   │  Worker          │
│   Vue, etc) │   Authorization: Token ...  │  (this project)  │
│             │                              │                  │
│             │   1. Validate token against  │  ┌────────────┐  │
│             │      tenant's backendUrl     │  │  Cloudflare │  │
│             │   2. Look up credentials     │  │  KV         │  │
│             │      from KV                 │  │  (tenants)  │  │
│             │   3. Return SHA-1 signature  │  └────────────┘  │
│             │ ◄─────────────────────────  │                  │
│             │   { signature, api_key,      └──────────────────┘
│             │     cloud_name, timestamp }
│             │
│             │   POST directly              ┌──────────────────┐
│             │ ──────────────────────────►  │  Cloudinary      │
│             │   file + signature           │  Upload API      │
│             │ ◄─────────────────────────  └──────────────────┘
│             │   { secure_url, public_id }
└─────────────┘
```

- **`POST /api/sign`** — Validates the caller's token against the tenant's backend URL, then looks up tenant credentials from KV and returns a SHA-1 signature so the client can upload directly to Cloudinary.
- **`POST /api/delete`** — Validates the caller's token, then signs and proxies a Cloudinary destroy call server-side.

Both API endpoints require an `Authorization` header. The token is forwarded to the tenant's configured `backendUrl` for validation — if the backend returns `200`, the request proceeds.

## Features

- **API token validation** — Both `/api/sign` and `/api/delete` forward the caller's `Authorization` header to each tenant's configured `backendUrl` before issuing signatures or performing deletions.
- **Edge signing** — Signatures are generated at the edge; no round-trip to a backend server.
- **Direct upload** — Files go straight from browser to Cloudinary (no bandwidth cost through the worker).
- **CORS enforcement** — Restrict API access to specific origins via `ALLOWED_ORIGINS`.
- **Admin UI** — Tenants are managed in the Next.js app in [`apps/admin`](../admin), which writes to the same KV namespace. The worker itself is API-only.

## Tech stack

- **Runtime**: Cloudflare Workers
- **Framework**: [Hono](https://hono.dev)
- **Storage**: Cloudflare KV
- **Language**: TypeScript
- **Testing**: Vitest

## Prerequisites

- Node.js 18+
- A Cloudflare account with Workers enabled
- A Cloudinary account

## Getting started

```bash
npm install
```

Copy the example env file:

```bash
cp .dev.vars.example .dev.vars
```

Configure your KV namespace in `wrangler.jsonc` — replace `PLACEHOLDER_KV_ID` with your actual KV namespace ID:

```jsonc
"kv_namespaces": [
  {
    "binding": "TENANTS",
    "id": "your_kv_namespace_id"
  }
]
```

Run the dev server:

```bash
npm run dev
```

Deploy:

```bash
npm run deploy
```

### Environment variables

| Variable           | Description                                                              |
| ------------------ | ------------------------------------------------------------------------ |
| `ALLOWED_ORIGINS`  | Comma-separated list of origins allowed by CORS                          |
| `TENANTS`          | KV namespace binding (configured in wrangler)                            |

### Tenant data model

Each tenant is stored in KV as a JSON object keyed by `companyId`:

```json
{
  "cloudName": "petracore-assets",
  "apiKey": "492819381928392",
  "apiSecret": "...",
  "backendUrl": "https://api.example.com/auth/validate"
}
```

| Field         | Description                                                     |
| ------------- | --------------------------------------------------------------- |
| `cloudName`   | Cloudinary cloud name                                           |
| `apiKey`      | Cloudinary API key                                              |
| `apiSecret`   | Cloudinary API secret (used to sign requests server-side)       |
| `backendUrl`  | URL called to validate the caller's `Authorization` token       |

The `backendUrl` must return HTTP 200 for valid tokens and anything else for invalid/expired ones. The worker makes a `GET` to this URL with the caller's `Authorization` header forwarded unchanged (scheme included, e.g. `Bearer abc`), with a 5 s timeout.

## API

All API endpoints require an `Authorization` header. The token is validated by the worker against the tenant's configured `backendUrl` — the request proceeds only if the backend returns HTTP 200.

```http
Authorization: Bearer <your-token>
```

### `POST /api/sign`

Request an upload signature for a tenant.

**Request body:**

| Field          | Type   | Required    | Description                            |
| -------------- | ------ | ----------- | -------------------------------------- |
| `company_id`   | string | Yes         | Tenant UUID registered in the admin UI |
| `folder`       | string | Recommended | Cloudinary folder to upload into       |
| `upload_preset`| string | No          | Cloudinary upload preset               |
| `public_id`    | string | No          | Custom public ID for the asset         |
| `transformation`| string | No         | e.g. `w_500,c_limit`                   |
| `...`          | any    | No          | Any extra fields are folded into the signature |

**Response:**

```json
{
  "signature": "abc123def...",
  "timestamp": 1750000000,
  "api_key": "492819381928392",
  "cloud_name": "petracore-assets",
  "upload_preset": "my_preset"
}
```

### `POST /api/delete`

Delete an asset from Cloudinary.

**Request body:**

| Field           | Type   | Required | Description                              |
| --------------- | ------ | -------- | ---------------------------------------- |
| `company_id`    | string | Yes      | Tenant UUID                              |
| `public_id`     | string | Yes      | Full public ID of the asset to delete    |
| `resource_type` | string | No       | `image` (default), `video`, or `raw`     |

**Response:**

```json
{
  "ok": true,
  "result": "ok"
}
```

## Client usage example

```typescript
async function handleUpload(file: File, companyId: string, authToken: string) {
  const { signature, timestamp, api_key, cloud_name } = await fetch('/api/sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authToken}`
    },
    body: JSON.stringify({ company_id: companyId, folder: 'uploads' })
  }).then(r => r.json())

  const form = new FormData()
  form.append('file', file)
  form.append('api_key', api_key)
  form.append('timestamp', timestamp)
  form.append('signature', signature)

  return fetch(`https://api.cloudinary.com/v1_1/${cloud_name}/auto/upload`, {
    method: 'POST',
    body: form
  }).then(r => r.json())
}
```

## Running tests

```bash
npm test
```

## Areas for improvement

- **Rate limiting** — No rate limiting on `/api/sign` or `/api/delete`. Could use Cloudflare Rate Limiting or a counter in KV.
- **Input validation** — Request bodies are not validated. A library like Zod would catch malformed payloads early.
- **Secret encryption** — API secrets are stored as plain JSON in KV. Consider encrypting them at rest using per-tenant keys.
- **Audit logging** — No record of who signed or deleted what. Useful for compliance.
- **More Cloudinary operations** — Only `upload` (via unsigned signing) and `destroy` are supported. Could add `rename`, `explicit`, `tag`, etc.
- **Allowing credentials to be stored in R2 or D1** — For more complex queries or relational data.
- **Testing coverage** — Signature helper and the API routes (with mocked KV/fetch) are unit-tested; there are no tests against real Cloudinary.

## License

MIT
