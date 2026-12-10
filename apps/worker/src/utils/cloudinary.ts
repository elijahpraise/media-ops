import type { ResourceType } from '../types'

async function hashHex(algorithm: 'SHA-1' | 'SHA-256', input: string): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function cloudinarySignature(
  params: Record<string, string | number>,
  apiSecret: string
): Promise<string> {
  const toSign = Object.keys(params)
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&')
  return hashHex('SHA-1', toSign + apiSecret)
}

export async function generateSignature(
  uploadParams: Record<string, string>,
  apiSecret: string
): Promise<{ signature: string; timestamp: number }> {
  const timestamp = Math.floor(Date.now() / 1000)
  const toSign: Record<string, string | number> = { ...uploadParams, timestamp }
  console.log(`[SIGN] Generating signature | timestamp=${timestamp} | params=${JSON.stringify(uploadParams)}`)
  const signature = await cloudinarySignature(toSign, apiSecret)
  console.log(`[SIGN] Signature generated successfully | timestamp=${timestamp}`)
  return { signature, timestamp }
}

const ALL_RESOURCE_TYPES: ResourceType[] = ['image', 'raw', 'video']

export async function destroyAsset(
  credentials: { apiKey: string; apiSecret: string; cloudName: string },
  publicId: string,
  resourceType: ResourceType
): Promise<{ ok: boolean; result: string }> {
  const typesToTry = [
    resourceType,
    ...ALL_RESOURCE_TYPES.filter(t => t !== resourceType)
  ]

  for (const rt of typesToTry) {
    const timestamp = Math.floor(Date.now() / 1000)
    const signature = await cloudinarySignature({ public_id: publicId, timestamp }, credentials.apiSecret)

    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: credentials.apiKey,
      signature
    })

    const destroyUrl = `https://api.cloudinary.com/v1_1/${credentials.cloudName}/${rt}/destroy`
    console.log(`[DELETE] Trying destroy | resource_type=${rt} | url=${destroyUrl} | public_id=${publicId}`)

    const res = await fetch(destroyUrl, { method: 'POST', body })
    const data = (await res.json()) as { result?: string }

    console.log(`[DELETE] Response | resource_type=${rt} | status=${res.status} | result=${data.result}`)

    if (res.ok && data.result === 'ok') {
      console.log(`[DELETE] Success | public_id=${publicId} | resource_type=${rt}`)
      return { ok: true, result: 'ok' }
    }

    if (data.result !== 'not found') {
      return { ok: false, result: data.result ?? 'error' }
    }
  }

  console.log(`[DELETE] Asset not found under any resource type | public_id=${publicId}`)
  return { ok: false, result: 'not found' }
}
