/**
 * Routes for testing background jobs (the app's Background page):
 *
 * - `POST /api/jobs/inbox`: keeps what a job sent. The same `Idempotency-Key` again is counted, not kept twice.
 *   `GET` lists the last 50, newest first, and `DELETE` empties it.
 * - `ANY /api/jobs/flaky?key=a&fail=2`: fails twice for `key`, then works. `&status=` and `&retryAfter=` choose
 *   how it fails.
 * - `GET /api/jobs/feed`: something to refresh, different each time.
 */

import { Router } from 'express'

/** One thing a job sent. */
interface InboxItem {
  key: string
  times: number
  /** Whether the request had an `Authorization` header. Its value isn't kept. */
  signedIn: boolean
  body: unknown
  receivedAt: string
}

const MAX_ITEMS = 50

/** Creates the job routes. Everything is kept in memory. */
export function jobsRouter(): Router {
  const router = Router()
  let inbox: InboxItem[] = []
  const tries = new Map<string, number>()

  router.post('/inbox', (req, res) => {
    const key = req.get('idempotency-key') ?? crypto.randomUUID()
    const known = inbox.find((item) => item.key === key)
    if (known) {
      known.times++
      res.json(known)
      return
    }
    const item: InboxItem = {
      key,
      times: 1,
      signedIn: req.get('authorization') !== undefined,
      body: req.body ?? null,
      receivedAt: new Date().toISOString(),
    }
    inbox = [item, ...inbox].slice(0, MAX_ITEMS)
    res.status(201).json(item)
  })

  router.get('/inbox', (_req, res) => {
    res.json({ items: inbox })
  })

  router.delete('/inbox', (_req, res) => {
    inbox = []
    tries.clear()
    res.status(204).end()
  })

  router.all('/flaky', (req, res) => {
    const key = String(req.query.key ?? 'default')
    const count = (tries.get(key) ?? 0) + 1
    tries.set(key, count)
    if (count > (Number(req.query.fail) || 0)) {
      res.json({ ok: true, tries: count })
      return
    }
    const status = Number(req.query.status) || 503
    if (req.query.retryAfter) res.set('Retry-After', String(req.query.retryAfter))
    res.status(status >= 400 && status <= 599 ? status : 503).json({ error: 'flaky', tries: count })
  })

  router.get('/feed', (_req, res) => {
    const time = new Date().toISOString()
    res.json({ time, items: [1, 2, 3].map((n) => ({ id: n, title: `Story ${n} at ${time}` })) })
  })

  return router
}
