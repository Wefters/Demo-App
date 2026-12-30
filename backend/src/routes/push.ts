/**
 * Routes for push messages (the app's Push page):
 *
 * - `GET /api/push`: which services are ready, what is missing, and how many phones are known.
 * - `POST /api/push/devices`: keeps a phone's address, `{ provider, target, environment, appId }`. An app sends it at
 *   every start. `DELETE` with `{ target }` forgets it, such as at sign-out.
 * - `POST /api/push/send`: sends `{ message, target?, delay? }` to one phone or to all, after `delay` seconds, which
 *   leaves time to close the app. Phones that are gone are forgotten.
 *
 * A real server also signs users in, keeps addresses with the user in a database, and lets nobody else send.
 */

import { Router } from 'express'
import type { PushDevice, PushMessage, PushResult } from '../push/message.ts'
import type { PushSenders } from '../push/keys.ts'

const MAX_DEVICES = 100
const MAX_DELAY = 60

/** Reads a phone's address, or `null` when it isn't one. */
function readDevice(body: unknown): PushDevice | null {
  const { provider, target, environment, appId } = (body ?? {}) as Partial<PushDevice>
  if (provider !== 'apns' && provider !== 'fcm') return null
  if (typeof target !== 'string' || target === '' || target.length > 4096) return null
  if (typeof appId !== 'string' || appId === '') return null
  return {
    provider,
    target,
    environment: environment === 'sandbox' ? 'sandbox' : 'production',
    appId,
  }
}

/** Creates the push routes. Phones are kept in memory. `senders` is read for each message, so new keys work at once. */
export function pushRouter(senders: () => PushSenders): Router {
  const router = Router()
  const devices = new Map<string, PushDevice>()

  router.get('/', (_req, res) => {
    const { apns, fcm, missing } = senders()
    res.json({ apns: apns !== undefined, fcm: fcm !== undefined, missing, devices: devices.size })
  })

  router.post('/devices', (req, res) => {
    const device = readDevice(req.body)
    if (!device) {
      res.status(400).json({ error: 'invalid_device', message: 'Send provider, target and appId.' })
      return
    }
    // Last, as the oldest are dropped first.
    devices.delete(device.target)
    devices.set(device.target, device)
    if (devices.size > MAX_DEVICES) devices.delete(devices.keys().next().value!)
    res.status(201).json({ devices: devices.size })
  })

  router.delete('/devices', (req, res) => {
    devices.delete(String((req.body as { target?: unknown } | undefined)?.target ?? ''))
    res.status(204).end()
  })

  router.post('/send', async (req, res) => {
    const { message, target, delay } = (req.body ?? {}) as {
      message?: PushMessage
      target?: string
      delay?: number
    }
    if (message === null || typeof message !== 'object') {
      res.status(400).json({ error: 'invalid_message', message: 'Send a message.' })
      return
    }
    const to = [...devices.values()].filter(
      (device) => target === undefined || device.target === target,
    )
    if (to.length === 0) {
      res.status(404).json({ error: 'no_device', message: 'No phone has sent its address yet.' })
      return
    }
    const seconds = Math.min(MAX_DELAY, Math.max(0, Number(delay) || 0))
    if (seconds > 0) {
      setTimeout(
        () => void sendAll(to, message).then((results) => console.log('Push:', results)),
        seconds * 1000,
      )
      res.status(202).json({ sendingIn: seconds, devices: to.length })
      return
    }
    res.json({ results: await sendAll(to, message) })
  })

  /** Sends a message to phones and forgets those that are gone. */
  async function sendAll(to: PushDevice[], message: PushMessage) {
    const ready = senders()
    return Promise.all(
      to.map(async (device) => {
        const result = await send(ready, device, message)
        if (!result.ok && result.gone) devices.delete(device.target)
        // Enough to tell phones apart; the address itself stays out of logs.
        return { provider: device.provider, target: `…${device.target.slice(-6)}`, ...result }
      }),
    )
  }

  return router
}

async function send(
  senders: PushSenders,
  device: PushDevice,
  message: PushMessage,
): Promise<PushResult> {
  const sender = senders[device.provider]
  if (!sender)
    return {
      ok: false,
      gone: false,
      status: 0,
      reason: `No key yet. ${senders.missing.join('; ')}`,
    }
  try {
    return await sender.send(device, message)
  } catch (error) {
    return {
      ok: false,
      gone: false,
      status: 0,
      reason: error instanceof Error ? error.message : String(error),
    }
  }
}
