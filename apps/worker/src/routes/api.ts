import { Hono } from 'hono'
import type { Context } from 'hono'
import type { Bindings, TenantData, SignResponse, DeleteResponse, ResourceType } from '../types'
import { generateSignature, destroyAsset } from '../utils/cloudinary'
import { validateClientToken } from '../utils/auth'

const api = new Hono<{ Bindings: Bindings }>()

async function requireAuth(c: Context<{ Bindings: Bindings }>, tenantData: TenantData) {
  const authHeader = c.req.header('Authorization')
  if (!authHeader) {
    return c.json({ error: 'Missing Authorization header' }, 400)
  }

  const valid = await validateClientToken(tenantData.backendUrl, authHeader)
  if (!valid) {
    return c.json({ error: 'Unauthorized: token validation failed' }, 401)
  }

  return null
}

api.post('/sign', async (c) => {
  try {
    const jsonBody = await c.req.json<Record<string, string>>()
    const { company_id, ...uploadParams } = jsonBody

    console.log(`[SIGN] Request body | body=${JSON.stringify(jsonBody)}`)

    if (!company_id) {
      console.warn('[SIGN] Rejected | reason=missing_company_id')
      return c.json({ error: 'Missing company_id parameter' }, 400)
    }

    const tenantDataRaw = await c.env.TENANTS.get(company_id)
    if (!tenantDataRaw) {
      console.warn(`[SIGN] Rejected | reason=tenant_not_found | company_id=${company_id}`)
      return c.json({ error: `Company metadata not found for ID: ${company_id}` }, 404)
    }

    console.log(`[SIGN] Tenant found | company_id=${company_id}`)

    const tenantData = JSON.parse(tenantDataRaw) as TenantData

    const authError = await requireAuth(c, tenantData)
    if (authError) {
      console.warn(`[SIGN] Rejected | reason=auth_failed | company_id=${company_id}`)
      return authError
    }

    console.log(`[SIGN] Auth passed | company_id=${company_id}`)

    const { signature, timestamp } = await generateSignature(uploadParams, tenantData.apiSecret)

    const response: SignResponse = {
      signature,
      timestamp,
      api_key: tenantData.apiKey,
      cloud_name: tenantData.cloudName
    }

    if (uploadParams.upload_preset) {
      response.upload_preset = uploadParams.upload_preset
    }

    console.log(`[SIGN] Success | response=${JSON.stringify(response)}`)
    return c.json(response)
  } catch (err) {
    console.error(`[SIGN] Error | error=${(err as Error).message}`)
    return c.json({ error: (err as Error).message }, 500)
  }
})

api.post('/delete', async (c) => {
  try {
    const { company_id, public_id, resource_type } = await c.req.json<{
      company_id?: string
      public_id?: string
      resource_type?: ResourceType
    }>()

    console.log(`[DELETE] Request received | company_id=${company_id} | public_id=${public_id} | resource_type=${resource_type ?? 'image'}`)

    if (!company_id) {
      console.warn('[DELETE] Rejected | reason=missing_company_id')
      return c.json({ error: 'Missing company_id parameter' }, 400)
    }

    if (!public_id) {
      console.warn('[DELETE] Rejected | reason=missing_public_id')
      return c.json({ error: 'Missing public_id parameter' }, 400)
    }

    const tenantDataRaw = await c.env.TENANTS.get(company_id)
    if (!tenantDataRaw) {
      console.warn(`[DELETE] Rejected | reason=tenant_not_found | company_id=${company_id}`)
      return c.json({ error: `Company metadata not found for ID: ${company_id}` }, 404)
    }

    console.log(`[DELETE] Tenant found | company_id=${company_id}`)

    const tenantData = JSON.parse(tenantDataRaw) as TenantData

    const authError = await requireAuth(c, tenantData)
    if (authError) {
      console.warn(`[DELETE] Rejected | reason=auth_failed | company_id=${company_id}`)
      return authError
    }

    console.log(`[DELETE] Auth passed | company_id=${company_id}`)

    const result = await destroyAsset(tenantData, public_id, resource_type ?? 'image')

    console.log(`[DELETE] Done | company_id=${company_id} | public_id=${public_id} | ok=${result.ok}`)
    return c.json(result satisfies DeleteResponse, result.ok ? 200 : 502)
  } catch (err) {
    console.error(`[DELETE] Error | error=${(err as Error).message}`)
    return c.json({ error: (err as Error).message }, 500)
  }
})

export default api
