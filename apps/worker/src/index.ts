import { Hono } from 'hono'
import type { Bindings } from './types'
import { apiCors } from './middleware/cors'
import api from './routes/api'

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', apiCors)
app.route('/api', api)

// Liveness probe / sanity check. The admin UI lives in apps/admin (Next.js).
app.get('/', (c) => c.json({ ok: true, service: 'media-ops-worker' }))
app.get('/health', (c) => c.json({ ok: true }))

export default app
