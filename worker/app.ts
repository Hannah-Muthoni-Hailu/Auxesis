import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { accountRoutes } from './routes-accounts.ts'
import { authRoutes } from './routes-auth.ts'
import { batchRoutes } from './routes-batches.ts'
import { formRoutes } from './routes-forms.ts'
import { priceRoutes } from './routes-prices.ts'
import { twoFactorRoutes } from './routes-2fa.ts'
import { recordRoutes } from './routes-records.ts'
import { loadUser } from './session.ts'
import type { AppEnv } from './types.ts'

export function createApp() {
  const app = new Hono<AppEnv>()

  app.use('/api/*', async (c, next) => {
    // Block other websites from making a signed-in visitor's browser change data.
    const origin = c.req.header('origin')
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && origin && new URL(origin).host !== new URL(c.req.url).host) {
      return c.json({ error: 'Request not allowed from this website' }, 403)
    }
    await next()
    c.header('Cache-Control', 'no-store')
    c.header('X-Content-Type-Options', 'nosniff')
  })
  app.use('/api/*', loadUser)

  app.route('/api/auth', authRoutes)
  app.route('/api/auth/2fa', twoFactorRoutes)
  app.route('/api/batches', batchRoutes)
  app.route('/api', recordRoutes)
  app.route('/api', formRoutes)
  app.route('/api', accountRoutes)
  app.route('/api', priceRoutes)

  app.notFound((c) => c.json({ error: 'Not found' }, 404))
  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
    console.error(err)
    return c.json({ error: 'Something went wrong. Please try again.' }, 500)
  })
  return app
}
