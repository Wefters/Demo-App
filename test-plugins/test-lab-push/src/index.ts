/** Opt-in device test plugin for the iOS push entitlement and silent push hook. Never published. */

import { definePlugin } from '@wefterjs/core'

export const TestLabPush = definePlugin<{
  /** Registers for remote notifications and resolves with the APNs device token (hex). */
  registerForPush: () => Promise<{ token: string }>
}>('test-lab-push', { registerForPush: true })
