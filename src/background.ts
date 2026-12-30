/**
 * The demo's background script (`background.entry` in `wefter.config.json`). It has no page: no `window`, no Vue
 * and no memory of earlier runs, only plugins that work in the background, `fetch` and timers.
 */

import { getPlatformInfo } from '@wefterjs/core'
import { FinalError, onTask, sendToApp } from '@wefterjs/background/worker'
import { Device } from '@wefterjs/device'
import { Network } from '@wefterjs/network'
import { Notifications } from '@wefterjs/notifications'
import { Storage } from '@wefterjs/storage'
import { FEED_KEY, SILENT_PUSH_KEY, VISITS_KEY } from './config/background'

/** Fetches the feed and stores it, so the app shows it at once when it opens. */
onTask<{ apiUrl: string }>('refreshFeed', async ({ data, signal }) => {
  const response = await fetch(`${data.apiUrl.replace(/\/+$/, '')}/jobs/feed`, { signal })
  if (!response.ok) throw new Error(`The feed answered ${response.status}`)
  const feed = await response.json()
  await Storage.set({ key: FEED_KEY, value: feed })
  return { stories: feed.items.length }
})

/** Counts how often the app was opened or left. */
onTask('countVisit', async ({ trigger }) => {
  const { value } = await Storage.get<Record<string, number>>({ key: VISITS_KEY })
  const visits = { ...value, [trigger]: (value?.[trigger] ?? 0) + 1 }
  await Storage.set({ key: VISITS_KEY, value: visits })
  return visits
})

/** Takes a while and tells the page how far it is. */
onTask<{ steps: number; stepMs: number }>('slowWork', async ({ data, signal }) => {
  for (let step = 1; step <= data.steps; step++) {
    await new Promise((resolve) => setTimeout(resolve, data.stepMs))
    if (signal.aborted) return { stoppedAt: step }
    sendToApp('progress', { step, steps: data.steps })
  }
  return { steps: data.steps }
})

/** Fails: for good when told so, otherwise until the third try. */
onTask<{ final?: boolean }>('fails', ({ data, attempt }) => {
  console.warn(`Try ${attempt} is about to fail`)
  if (data?.final) throw new FinalError('This never works, so it is not tried again.')
  if (attempt < 3) throw new Error(`Try ${attempt} failed on purpose.`)
  return { attempt }
})

/** Sends what the user typed into a notification to the backend, without opening the app. */
onTask<{ apiUrl: string }>('sendReply', async ({ data, event, signal }) => {
  const { id, actionId, input } = event as { id: string; actionId: string; input?: string }
  const response = await fetch(`${data.apiUrl}/jobs/inbox`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, actionId, input }),
    signal,
  })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  await Notifications.show({ title: 'Sent', body: input ?? actionId, sound: false })
})

/** Keeps what the last silent push brought, so the Push page can show it. */
onTask('silentPush', async ({ event }) => {
  const value = { at: new Date().toISOString(), event: event as object }
  await Storage.set({ key: SILENT_PUSH_KEY, value })
  return value
})

/** Shows what a background script can use. */
onTask('inspect', async ({ data, event, signal: _, ...context }) => {
  const { connected } = await Network.getStatus()
  const { model } = await Device.getInfo()
  return {
    context,
    data,
    event,
    platform: getPlatformInfo().platform,
    environment: getPlatformInfo().environment,
    window: typeof window,
    document: typeof document,
    localStorage: typeof localStorage,
    connected,
    hasModel: typeof model === 'string',
    query: new URL('/a?b=c d', 'https://example.com').search,
    text: new TextDecoder().decode(new TextEncoder().encode('é😀')),
    uuid: crypto.randomUUID().length,
  }
})
