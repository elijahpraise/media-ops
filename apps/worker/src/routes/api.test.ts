import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../index'
import type { Bindings, TenantData } from '../types'

const tenant: TenantData = {
  cloudName: 'acme-media',
  apiKey: '123456789012345',
  apiSecret: 'shh',
  backendUrl: 'https://api.example.com/auth/verify',
}

function env(tenants: Record<string, TenantData> = { acme: tenant }, extra: Partial<Bindings> = {}): Bindings {
  return {
    TENANTS: {
      get: async (k: string) => (tenants[k] ? JSON.stringify(tenants[k]) : null),
    } as unknown as KVNamespace,
    ...extra,
  }
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}, e = env()) =>
  app.request(
    path,
    { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) },
    e,
  )

afterEach(() => vi.unstubAllGlobals())

describe('POST /api/sign', () => {
  it('rejects a missing company_id', async () => {
    const res = await post('/api/sign', { folder: 'x' })
    expect(res.status).toBe(400)
  })

  it('404s for an unknown company', async () => {
    const res = await post('/api/sign', { company_id: 'nope' }, { Authorization: 'Bearer t' })
    expect(res.status).toBe(404)
  })

  it('400s without an Authorization header', async () => {
    const res = await post('/api/sign', { company_id: 'acme' })
    expect(res.status).toBe(400)
  })

  it('401s when the backend rejects the token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 401 })))
    const res = await post('/api/sign', { company_id: 'acme' }, { Authorization: 'Bearer bad' })
    expect(res.status).toBe(401)
  })

  it('returns a signature when the backend returns 200, forwarding the header as-is', async () => {
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const res = await post('/api/sign', { company_id: 'acme', folder: 'uploads', upload_preset: 'p' }, { Authorization: 'Bearer good' })
    expect(res.status).toBe(200)
    const json = (await res.json()) as Record<string, unknown>
    expect(json.signature).toMatch(/^[a-f0-9]{40}$/)
    expect(json.api_key).toBe(tenant.apiKey)
    expect(json.cloud_name).toBe(tenant.cloudName)
    expect(json.upload_preset).toBe('p')
    expect(json).not.toHaveProperty('apiSecret')
    expect(fetchMock).toHaveBeenCalledWith(
      tenant.backendUrl,
      expect.objectContaining({ headers: { Authorization: 'Bearer good' } }),
    )
  })
})

describe('POST /api/delete', () => {
  it('requires company_id and public_id', async () => {
    expect((await post('/api/delete', { public_id: 'a' })).status).toBe(400)
    expect((await post('/api/delete', { company_id: 'acme' })).status).toBe(400)
  })

  it('falls through resource types until Cloudinary finds the asset', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === tenant.backendUrl) return new Response('ok', { status: 200 })
      urls.push(url)
      return Response.json({ result: url.includes('/raw/') ? 'ok' : 'not found' })
    }))
    const res = await post('/api/delete', { company_id: 'acme', public_id: 'doc.pdf' }, { Authorization: 'Bearer good' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, result: 'ok' })
    expect(urls.map((u) => u.split('/').at(-2))).toEqual(['image', 'raw'])
  })
})

describe('CORS', () => {
  it('answers preflight with 204', async () => {
    const res = await app.request('/api/sign', { method: 'OPTIONS', headers: { Origin: 'https://a.com' } }, env())
    expect(res.status).toBe(204)
  })

  it('only echoes allow-listed origins', async () => {
    const e = env({ acme: tenant }, { ALLOWED_ORIGINS: 'https://a.com, https://b.com' })
    const ok = await app.request('/api/sign', { method: 'OPTIONS', headers: { Origin: 'https://b.com' } }, e)
    const bad = await app.request('/api/sign', { method: 'OPTIONS', headers: { Origin: 'https://evil.com' } }, e)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('https://b.com')
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBe('null')
  })
})

describe('health', () => {
  it('GET / reports ok', async () => {
    const res = await app.request('/', {}, env())
    expect(await res.json()).toEqual({ ok: true, service: 'media-ops-worker' })
  })
})
