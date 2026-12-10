import type { Context, Next } from 'hono'
import type { Bindings } from '../types'

export async function apiCors(c: Context<{ Bindings: Bindings }>, next: Next) {
  const origin = c.req.header('Origin') ?? ''
  const allowed = c.env.ALLOWED_ORIGINS?.split(',').map(s => s.trim()) ?? []

  const corsOrigin = !allowed.length || allowed.includes('*')
    ? '*'
    : allowed.includes(origin)
      ? origin
      : 'null'

  c.header('Access-Control-Allow-Origin', corsOrigin)
  c.header('Access-Control-Allow-Methods', 'POST, OPTIONS')
  c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type')

  if (corsOrigin !== '*') {
    c.header('Vary', 'Origin')
  }

  if (c.req.method === 'OPTIONS') {
    return c.body(null, 204)
  }

  await next()
}
