/**
 * Device test plugin for the community plugin features. Used by the Test Lab page in Demo-App; never
 * published. Methods for the other platform reject with `UNAVAILABLE`.
 */

import { definePlugin } from '@wefterjs/core'

/** One line of the hook log: a native entry point that ran, possibly with no page open. */
export interface HookLogEntry {
  /** Milliseconds since 1970. */
  time: number
  plugin: string
  event: string
  detail: string
}

export interface DeclaredValues {
  /** Android: application meta-data, filled from `pluginConfig.testLabApiKey`. */
  appMetaData?: string | null
  /** Android: the provider's meta-data from plugin.json. */
  providerMetaData?: string | null
  /** iOS: `TestLabValue` from Info.plist. */
  infoPlistValue?: string | null
  /** iOS: merged `UIBackgroundModes`. */
  backgroundModes?: string[]
  /** iOS: `BGTaskSchedulerPermittedIdentifiers`. */
  permittedTaskIds?: string[]
}

export const TestLab = definePlugin<{
  /** Android 13+: the notification permission the service needs. */
  checkPermissions: () => Promise<{ notifications: 'granted' | 'prompt' | 'denied' | 'limited' }>
  requestPermissions: () => Promise<{ notifications: 'granted' | 'prompt' | 'denied' | 'limited' }>
  getHookLog: () => Promise<{ entries: HookLogEntry[] }>
  clearHookLog: () => Promise<void>
  setThrowOnNextLaunch: (options: { enabled: boolean }) => Promise<void>
  readDeclaredValues: () => Promise<DeclaredValues>
  canSeeOtherApp: () => Promise<{ target: string; visible: boolean }>
  getIcon: () => Promise<{ dataUrl: string }>
  playChime: () => Promise<{ playing: boolean }>
  startService: () => Promise<{ started: boolean }>
  shareFile: () => Promise<{ uri: string }>
  okHttpVersion: () => Promise<{ version: string }>
  callAar: () => Promise<{ greeting: string }>
  scheduleBackgroundTask: () => Promise<{ identifier: string }>
  startBackgroundDownload: () => Promise<{ started: boolean }>
}>('test-lab', {
  checkPermissions: true,
  requestPermissions: true,
  getHookLog: true,
  clearHookLog: true,
  setThrowOnNextLaunch: true,
  readDeclaredValues: true,
  canSeeOtherApp: true,
  getIcon: true,
  playChime: true,
  startService: true,
  shareFile: true,
  okHttpVersion: true,
  callAar: true,
  scheduleBackgroundTask: true,
  startBackgroundDownload: true,
})
