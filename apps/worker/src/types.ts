export type Bindings = {
  TENANTS: KVNamespace
  /** Comma-separated list of origins allowed by CORS. Empty or "*" allows any origin. */
  ALLOWED_ORIGINS?: string
}

/** Stored in KV under the company ID. Keep in sync with StoredTenant in apps/admin/lib/tenants.ts */
export type TenantData = {
  cloudName: string
  apiKey: string
  apiSecret: string
  backendUrl: string
  /** Written by the admin app's "Test credentials"; the worker ignores it. */
  lastCheck?: { ok: boolean; at: number }
}

export type ResourceType = 'image' | 'raw' | 'video'

export type SignResponse = {
  signature: string
  timestamp: number
  api_key: string
  cloud_name: string
  upload_preset?: string
}

export type DeleteResponse = {
  ok: boolean
  result: string
}
