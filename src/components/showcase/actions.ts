/** Buttons of a plugin page, and running them with their result in the page's console. */

import { ref } from 'vue'
import type { LogItem } from './ShowcaseConsole.vue'

/** A button: its label and what it does. */
export interface ShowcaseAction {
  label: string
  run: () => Promise<unknown>
}

/** Buttons that belong together. */
export interface ActionGroup {
  title: string
  desc: string
  actions: ShowcaseAction[]
}

/** Runs buttons and logs their results. `after` runs each time, such as to refresh a list. */
export function useActions(after: () => Promise<unknown> = async () => {}) {
  const logs = ref<LogItem[]>([])

  function log(method: string, status: 'success' | 'error', data: unknown) {
    logs.value.unshift({ method, status, data, timestamp: new Date().toLocaleTimeString() })
  }

  async function perform(action: ShowcaseAction) {
    try {
      log(action.label, 'success', (await action.run()) ?? null)
    } catch (error) {
      const { code, message } = error as { code?: string; message?: string }
      log(action.label, 'error', { code, message: message ?? String(error) })
    }
    await after().catch((error: unknown) => log('refresh', 'error', { message: String(error) }))
  }

  return { logs, log, perform }
}
