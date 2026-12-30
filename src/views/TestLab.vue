<template>
  <ModulePage
    icon="FlaskConical"
    title="Test Lab"
    desc="@wefterjs/test-lab · community plugin features"
    info="Checks the native features plugins can now declare: components, meta-data, Info.plist keys, resources, binaries, lifecycle hooks and background tasks. Hooks run when no page is open, so they write to a hook log on the device; refresh it after each manual step."
  >
    <div class="flex items-center gap-2 text-xs">
      <span class="px-2.5 py-1 rounded-lg bg-accent-subtle text-accent font-bold uppercase">{{
        platform
      }}</span>
      <span v-if="platform === 'web'" class="text-text-tertiary">
        Open this page in the native app: the checks need the test plugins' native code.
      </span>
    </div>

    <!-- Automatic checks -->
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">
          Automatic checks
        </h3>
        <button :class="buttonClass" :disabled="running" @click="runChecks">
          <Icons name="Play" :size="14" />
          <span>{{ running ? 'Running…' : 'Run all' }}</span>
        </button>
      </div>
      <div
        v-for="check in visibleChecks"
        :key="check.id"
        class="flex items-start gap-3 p-3 bg-surface-raised border border-border-subtle rounded-xl"
      >
        <span
          :class="[
            'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0',
            badgeClass(check.status),
          ]"
        >
          {{ check.status }}
        </span>
        <div class="flex flex-col gap-0.5 min-w-0">
          <span class="text-xs font-semibold text-text-primary">{{ check.label }}</span>
          <span class="text-[11px] text-text-tertiary">{{ check.expect }}</span>
          <span v-if="check.detail" class="text-[11px] font-mono text-text-secondary break-all">{{
            check.detail
          }}</span>
        </div>
      </div>
      <img
        v-if="iconUrl"
        :src="iconUrl"
        alt="Plugin icon"
        class="w-12 h-12 rounded-lg self-start"
      />
    </div>

    <!-- Actions -->
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">Actions</h3>
      <div class="grid grid-cols-2 gap-2">
        <button :class="buttonClass" @click="call('playChime', () => TestLab.playChime())">
          <Icons name="Volume2" :size="14" /><span>Play chime</span>
        </button>
        <button
          v-if="platform !== 'ios'"
          :class="buttonClass"
          @click="call('startService', () => TestLab.startService())"
        >
          <Icons name="Activity" :size="14" /><span>Start service (10 s)</span>
        </button>
        <button
          v-if="platform !== 'ios'"
          :class="buttonClass"
          @click="call('shareFile', () => TestLab.shareFile())"
        >
          <Icons name="Share2" :size="14" /><span>Share a file</span>
        </button>
        <button
          v-if="platform !== 'android'"
          :class="buttonClass"
          @click="call('scheduleBackgroundTask', () => TestLab.scheduleBackgroundTask())"
        >
          <Icons name="Clock" :size="14" /><span>Schedule task</span>
        </button>
        <button
          v-if="platform !== 'android'"
          :class="buttonClass"
          @click="call('startBackgroundDownload', () => TestLab.startBackgroundDownload())"
        >
          <Icons name="Download" :size="14" /><span>Background download</span>
        </button>
        <button
          :class="buttonClass"
          @click="
            call('setThrowOnNextLaunch', () => TestLab.setThrowOnNextLaunch({ enabled: true }))
          "
        >
          <Icons name="Bomb" :size="14" /><span>Throw on next launch</span>
        </button>
        <button
          v-if="platform !== 'android'"
          :class="buttonClass"
          @click="call('registerForPush', () => TestLabPush.registerForPush())"
        >
          <Icons name="BellRing" :size="14" /><span>Push token (opt-in)</span>
        </button>
      </div>
    </div>

    <!-- Hook log -->
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">Hook log</h3>
        <div class="flex items-center gap-2">
          <button :class="buttonClass" @click="refreshLog">
            <Icons name="RefreshCw" :size="14" /><span>Refresh</span>
          </button>
          <button :class="dangerButtonClass" @click="clearLog">
            <Icons name="Trash2" :size="14" /><span>Clear</span>
          </button>
        </div>
      </div>
      <div class="flex items-center gap-2 text-xs">
        <span
          :class="[
            'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase',
            badgeClass(launchOrder.status),
          ]"
        >
          {{ launchOrder.status }}
        </span>
        <span class="text-text-secondary">{{ launchOrder.detail }}</span>
      </div>
      <div v-if="log.length === 0" class="text-xs text-text-tertiary">
        No entries yet. Relaunch the app, then refresh.
      </div>
      <div
        v-for="(entry, index) in log"
        :key="index"
        class="grid grid-cols-[auto_1fr] gap-x-3 px-3 py-2 bg-surface-raised border border-border-subtle rounded-lg text-[11px]"
      >
        <span class="font-mono text-text-tertiary">{{ formatTime(entry.time) }}</span>
        <span class="font-semibold text-text-primary">{{ entry.plugin }} · {{ entry.event }}</span>
        <span></span>
        <span class="text-text-secondary break-all">{{ entry.detail }}</span>
      </div>
    </div>

    <!-- Manual steps -->
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <h3 class="text-xs font-bold uppercase tracking-wider text-text-muted m-0">Manual steps</h3>
      <div v-for="step in visibleSteps" :key="step.label" class="flex flex-col gap-1.5">
        <span class="text-xs font-semibold text-text-primary">{{ step.label }}</span>
        <span class="text-[11px] text-text-tertiary">{{ step.note }}</span>
        <div v-if="step.command" class="flex items-start gap-2">
          <code
            class="flex-1 p-2 bg-surface-raised border border-border-subtle rounded-lg text-[11px] font-mono break-all"
          >
            {{ step.command }}
          </code>
          <button :class="buttonClass" @click="copy(step.command)">
            <Icons name="Copy" :size="14" />
          </button>
        </div>
      </div>
    </div>

    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/**
 * Test Lab: runs the device checks for the community plugin features, using the test plugins in
 * `test-plugins/` (`test-lab`, `test-lab-order`, and the opt-in `test-lab-push`).
 */

import { computed, onMounted, ref } from 'vue'
import { getPlatformInfo } from '@wefterjs/core'
import { TestLab, type HookLogEntry } from '@wefterjs/test-lab'
import { TestLabPush } from '@wefterjs/test-lab-push'
import ModulePage from '@/components/common/ModulePage.vue'
import ShowcaseConsole, { type LogItem } from '@/components/showcase/ShowcaseConsole.vue'
import Icons from '@/components/common/Icons.vue'

type Status = 'idle' | 'pass' | 'fail'
type Platform = 'android' | 'ios' | 'web'

interface Check {
  id: string
  label: string
  expect: string
  platform: 'android' | 'ios' | 'both'
  status: Status
  detail?: string
}

/** Application ids from wefter.config.json, for the adb commands. */
const APP_IDS = 'dev.sandip.wefter.demo (development) or com.wefter.demo (production)'
const DEV_APP_ID = 'dev.sandip.wefter.demo'

const platform = getPlatformInfo().platform as Platform
const running = ref(false)
const iconUrl = ref('')
const log = ref<HookLogEntry[]>([])
const logs = ref<LogItem[]>([])

const buttonClass =
  'flex items-center justify-center gap-1.5 px-3 py-2 bg-accent-subtle hover:bg-accent/20 text-accent text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50'
const dangerButtonClass =
  'flex items-center gap-1.5 px-3 py-2 bg-danger-subtle hover:bg-danger-bg/40 text-danger-text text-xs font-semibold rounded-xl transition-colors cursor-pointer'

const checks = ref<Check[]>([
  {
    id: 'appMetaData',
    label: 'Application meta-data from pluginConfig',
    expect: 'test-lab-key-123',
    platform: 'android',
    status: 'idle',
  },
  {
    id: 'providerMetaData',
    label: 'Provider meta-data (provider component)',
    expect: 'declared-in-plugin-json',
    platform: 'android',
    status: 'idle',
  },
  {
    id: 'queries',
    label: 'Package visibility (<queries> for Chrome)',
    expect: 'visible: true when Chrome is installed',
    platform: 'android',
    status: 'idle',
  },
  {
    id: 'okhttp',
    label: 'OkHttp version from the Gradle platform (BoM)',
    expect: '4.12.0',
    platform: 'android',
    status: 'idle',
  },
  {
    id: 'aar',
    label: 'Class from the local .aar',
    expect: 'Hello from test-lab-native.aar',
    platform: 'android',
    status: 'idle',
  },
  {
    id: 'infoPlist',
    label: 'Info.plist key (TestLabValue)',
    expect: 'declared-in-plugin-json',
    platform: 'ios',
    status: 'idle',
  },
  {
    id: 'backgroundModes',
    label: 'Merged UIBackgroundModes',
    expect: 'contains fetch',
    platform: 'ios',
    status: 'idle',
  },
  {
    id: 'taskIds',
    label: 'BGTaskSchedulerPermittedIdentifiers',
    expect: 'contains dev.wefter.testlab.refresh',
    platform: 'ios',
    status: 'idle',
  },
  {
    id: 'canOpenURL',
    label: 'canOpenURL (LSApplicationQueriesSchemes)',
    expect: 'visible: true when Chrome is installed',
    platform: 'ios',
    status: 'idle',
  },
  {
    id: 'icon',
    label: 'Plugin image resource',
    expect: 'a teal icon with a tick appears below',
    platform: 'both',
    status: 'idle',
  },
])

const visibleChecks = computed(() =>
  checks.value.filter(
    (c) => c.platform === 'both' || platform === 'web' || c.platform === platform,
  ),
)

const steps = [
  {
    platform: 'android',
    label: 'Trim memory hook',
    note: 'Then refresh the log: test-lab · onTrimMemory.',
    command: `adb shell am send-trim-memory ${DEV_APP_ID} RUNNING_LOW`,
  },
  {
    platform: 'android',
    label: 'Configuration hook',
    note: 'Rotate the device or switch dark mode, then refresh: test-lab · onConfigurationChanged.',
  },
  {
    platform: 'android',
    label: 'Boot receiver',
    note: `Or reboot the device. Then refresh: test-lab · bootReceiver. App ids: ${APP_IDS}.`,
    command: `adb shell am broadcast -a android.intent.action.BOOT_COMPLETED -p ${DEV_APP_ID}`,
  },
  {
    platform: 'both',
    label: 'Throwing launch hook',
    note: 'Tap "Throw on next launch", force-quit the app and open it again. The log shows test-lab throwing and test-lab-order still logging; the native log shows Wefter\'s error line.',
  },
  {
    platform: 'ios',
    label: 'Background task',
    note: 'Tap "Schedule task" on a real device, pause the app in Xcode (Debug > Pause), run this in the debugger console, then continue. Refresh: test-lab · performBackgroundTask.',
    command:
      'e -l objc -- (void)[[BGTaskScheduler sharedScheduler] _simulateLaunchForTaskWithIdentifier:@"dev.wefter.testlab.refresh"]',
  },
  {
    platform: 'ios',
    label: 'Background URL session',
    note: 'Tap "Background download" and go to the home screen at once. When it finishes, open the app and refresh: handleEventsForBackgroundURLSession, download.finished, download.eventsDelivered.',
  },
  {
    platform: 'ios',
    label: 'Silent push (opt-in test-lab-push)',
    note: 'Add @wefterjs/test-lab-push to wefter.config.json plugins, sync, build on a device, tap "Push token", then send this payload with your APNs key (apns-push-type: background, apns-priority: 5) while the app is in the background.',
    command: '{"aps":{"content-available":1},"testLab":true}',
  },
  {
    platform: 'ios',
    label: 'Privacy manifest',
    note: 'Product > Archive, then in the Organizer: right-click the archive > Generate Privacy Report. It lists the UserDefaults reason CA92.1 from test-lab.',
  },
]

const visibleSteps = computed(() =>
  steps.filter((s) => s.platform === 'both' || platform === 'web' || s.platform === platform),
)

/** Launch order check: the last launch's test-lab hook comes before test-lab-order's (and the provider first on Android). */
const launchOrder = computed<{ status: Status; detail: string }>(() => {
  const launchEvent = platform === 'ios' ? 'appDidFinishLaunching' : 'onApplicationCreate'
  const last = (plugin: string, event: string) =>
    log.value.reduce(
      (found, entry, index) => (entry.plugin === plugin && entry.event === event ? index : found),
      -1,
    )
  // `log` is newest first, so a smaller index is later.
  const lab = last('test-lab', launchEvent)
  const order = last('test-lab-order', launchEvent)
  if (lab < 0 || order < 0) return { status: 'idle', detail: 'Launch order: no launch logged yet' }
  if (!(order < lab))
    return { status: 'fail', detail: 'Launch order: test-lab-order ran before test-lab' }
  if (platform === 'android') {
    const provider = last('test-lab', 'provider.onCreate')
    if (provider < 0 || provider < lab)
      return { status: 'fail', detail: 'Launch order: provider did not run first' }
    return { status: 'pass', detail: 'Launch order: provider → test-lab → test-lab-order' }
  }
  return { status: 'pass', detail: 'Launch order: test-lab → test-lab-order' }
})

function badgeClass(status: Status) {
  if (status === 'pass') return 'bg-success/15 text-success'
  if (status === 'fail') return 'bg-danger-subtle text-danger-text'
  return 'bg-surface text-text-tertiary border border-border-subtle'
}

function formatTime(time: number) {
  return new Date(time).toLocaleTimeString()
}

function now() {
  return new Date().toLocaleTimeString()
}

function setCheck(id: string, pass: boolean, detail: unknown) {
  const check = checks.value.find((c) => c.id === id)
  if (!check) return
  check.status = pass ? 'pass' : 'fail'
  check.detail = typeof detail === 'string' ? detail : JSON.stringify(detail)
}

/** Calls a plugin method and logs the result in the console card. */
async function call<T>(method: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    const data = await fn()
    logs.value.unshift({
      method: `TestLab.${method}`,
      status: 'success',
      data: data ?? {},
      timestamp: now(),
    })
    return data
  } catch (err: any) {
    logs.value.unshift({
      method: `TestLab.${method}`,
      status: 'error',
      data: { code: err?.code, error: err?.message || String(err) },
      timestamp: now(),
    })
    return undefined
  }
}

/** Runs one check, marking it failed when the call itself fails. */
async function check(id: string, fn: () => Promise<void>) {
  try {
    await fn()
  } catch (err: any) {
    setCheck(id, false, err?.message || String(err))
  }
}

async function runChecks() {
  running.value = true
  try {
    if (platform !== 'ios') {
      await check('appMetaData', async () => {
        const values = await TestLab.readDeclaredValues()
        setCheck('appMetaData', values.appMetaData === 'test-lab-key-123', values.appMetaData)
        setCheck(
          'providerMetaData',
          values.providerMetaData === 'declared-in-plugin-json',
          values.providerMetaData,
        )
      })
      await check('queries', async () => {
        const result = await TestLab.canSeeOtherApp()
        setCheck('queries', result.visible, result)
      })
      await check('okhttp', async () => {
        const { version } = await TestLab.okHttpVersion()
        setCheck('okhttp', version === '4.12.0', version)
      })
      await check('aar', async () => {
        const { greeting } = await TestLab.callAar()
        setCheck('aar', greeting === 'Hello from test-lab-native.aar', greeting)
      })
    }
    if (platform !== 'android') {
      await check('infoPlist', async () => {
        const values = await TestLab.readDeclaredValues()
        setCheck(
          'infoPlist',
          values.infoPlistValue === 'declared-in-plugin-json',
          values.infoPlistValue,
        )
        setCheck(
          'backgroundModes',
          (values.backgroundModes ?? []).includes('fetch'),
          values.backgroundModes,
        )
        setCheck(
          'taskIds',
          (values.permittedTaskIds ?? []).includes('dev.wefter.testlab.refresh'),
          values.permittedTaskIds,
        )
      })
      await check('canOpenURL', async () => {
        const result = await TestLab.canSeeOtherApp()
        setCheck('canOpenURL', result.visible, result)
      })
    }
    await check('icon', async () => {
      const { dataUrl } = await TestLab.getIcon()
      iconUrl.value = dataUrl
      setCheck(
        'icon',
        dataUrl.startsWith('data:image/png;base64,'),
        `${Math.round(dataUrl.length / 1024)} KB data URL`,
      )
    })
    await refreshLog()
  } finally {
    running.value = false
  }
}

async function refreshLog() {
  const result = await call('getHookLog', () => TestLab.getHookLog())
  if (result) log.value = [...result.entries].sort((a, b) => b.time - a.time)
}

async function clearLog() {
  await call('clearHookLog', () => TestLab.clearHookLog())
  log.value = []
}

async function copy(text: string) {
  await navigator.clipboard?.writeText(text)
}

onMounted(() => {
  if (platform !== 'web') refreshLog()
})
</script>
