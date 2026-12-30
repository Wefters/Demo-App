<template>
  <ModulePage
    icon="Bug"
    title="Error Test Plugin"
    desc="@wefterjs/error-test"
    info="A plugin that fails on purpose. Each button makes native code fail in a different way, so you can see how the error reaches JavaScript (code, message and, in debug builds, the native stack)."
  >
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">Calls</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          v-for="call in calls"
          :key="call.method"
          :class="[buttonBase, call.tone]"
          @click="run(call.method, call.run)"
        >
          <Icons :name="call.icon" :size="15" />
          <span>{{ call.label }}</span>
        </button>
      </div>
      <p class="text-[11px] text-text-tertiary m-0">
        "Ping" should succeed; the throw buttons should fail with a native exception; "Reject with
        code" fails cleanly with its own error code.
      </p>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">Held event</h3>
      <p class="text-xs text-text-secondary m-0">
        The plugin sends <code class="font-mono">errorTest:held</code> after 1 s; the page only
        starts listening after 3 s. A held event waits for the listener instead of being lost.
      </p>
      <button :class="[buttonBase, neutral]" :disabled="waiting" @click="sendHeldEvent">
        <Icons name="Timer" :size="15" />
        <span>{{ waiting ? 'Waiting 3 s before listening…' : 'Send, then listen 3 s later' }}</span>
      </button>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">
          Lifecycle log
        </h3>
        <button :class="[smallButton]" @click="refreshLifecycle">
          <Icons name="RefreshCw" :size="14" />
          <span>Refresh</span>
        </button>
      </div>
      <div
        class="px-3 py-2 bg-surface-raised rounded-xl text-xs font-mono text-text-primary break-all"
      >
        {{ lifecycle.length ? lifecycle.join(' → ') : 'No lifecycle events yet' }}
      </div>
      <p class="text-[11px] text-text-tertiary m-0">
        Leave the app and come back, then refresh: the plugin records the background and foreground
        callbacks it received.
      </p>
    </div>

    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/** Demo of `@wefterjs/error-test`: native failures, a held event, the lifecycle log and activity results. */

import { onBeforeUnmount, onMounted, ref } from 'vue'
import { registerHook } from '@wefterjs/core'
import { ErrorTest } from '@wefterjs/error-test'
import ModulePage from '@/components/common/ModulePage.vue'
import ShowcaseConsole, { type LogItem } from '@/components/showcase/ShowcaseConsole.vue'
import Icons from '@/components/common/Icons.vue'

const buttonBase =
  'py-2.5 px-3 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60'
const success = 'bg-success-bg/40 hover:bg-success-bg/70 text-success'
const danger = 'bg-danger-bg/40 hover:bg-danger-bg/70 text-danger-text'
const warning = 'bg-warning-bg/40 hover:bg-warning-bg/70 text-warning-text'
const neutral =
  'bg-surface-raised hover:bg-accent-subtle border border-border-subtle text-text-primary'
const smallButton =
  'flex items-center gap-1.5 px-3 py-1.5 bg-accent-subtle hover:bg-accent/20 text-accent text-xs font-semibold rounded-xl transition-colors cursor-pointer'

const calls = [
  {
    method: 'ping',
    label: 'Ping (succeeds)',
    icon: 'CheckCircle2',
    tone: success,
    run: () => ErrorTest.ping(),
  },
  {
    method: 'throwRuntime',
    label: 'Throw runtime exception',
    icon: 'XCircle',
    tone: danger,
    run: () => ErrorTest.throwRuntime(),
  },
  {
    method: 'throwNullPointer',
    label: 'Throw null pointer',
    icon: 'XCircle',
    tone: danger,
    run: () => ErrorTest.throwNullPointer(),
  },
  {
    method: 'throwNested',
    label: 'Throw nested exception',
    icon: 'XCircle',
    tone: danger,
    run: () => ErrorTest.throwNested(),
  },
  {
    method: 'rejectWithCode',
    label: 'Reject with code',
    icon: 'AlertTriangle',
    tone: warning,
    run: () => ErrorTest.rejectWithCode(),
  },
  {
    method: 'launchForResultTest',
    label: 'Open settings, wait for return (Android)',
    icon: 'ExternalLink',
    tone: neutral,
    run: () => ErrorTest.launchForResultTest(),
  },
]

const logs = ref<LogItem[]>([])
const lifecycle = ref<string[]>([])
const waiting = ref(false)
let stopListening: (() => void) | undefined
let listenTimer: ReturnType<typeof setTimeout> | undefined

function now() {
  return new Date().toLocaleTimeString()
}

function log(method: string, status: 'success' | 'error', data: unknown) {
  logs.value.unshift({ method: `ErrorTest.${method}`, status, data, timestamp: now() })
}

/** Runs one call and logs its result or its error (code, message and native stack when present). */
async function run(method: string, call: () => Promise<unknown>) {
  try {
    log(method, 'success', await call())
  } catch (err: any) {
    log(method, 'error', {
      code: err?.code,
      message: err?.message ?? String(err),
      nativeStack: err?.nativeStack,
    })
  }
}

/** Schedules the held event, then registers the listener 3 seconds later. */
async function sendHeldEvent() {
  stopListening?.()
  const sentAt = Date.now()
  try {
    await ErrorTest.holdEvent({ delayMs: 1000, data: { sentAt } })
    log('holdEvent', 'success', { scheduled: true })
  } catch (err: any) {
    log('holdEvent', 'error', { message: err?.message ?? String(err) })
    return
  }
  waiting.value = true
  listenTimer = setTimeout(() => {
    waiting.value = false
    const subscription = registerHook('errorTest:held', (data) => {
      log('errorTest:held received', 'success', { data, listenedAfterMs: Date.now() - sentAt })
      subscription.remove()
      stopListening = undefined
    })
    stopListening = () => subscription.remove()
  }, 3000)
}

async function refreshLifecycle() {
  try {
    const result = await ErrorTest.lifecycleLog()
    lifecycle.value = result.events.slice(-8)
    log('lifecycleLog', 'success', result)
  } catch (err: any) {
    log('lifecycleLog', 'error', { message: err?.message ?? String(err) })
  }
}

onMounted(refreshLifecycle)
onBeforeUnmount(() => {
  clearTimeout(listenTimer)
  stopListening?.()
})
</script>
