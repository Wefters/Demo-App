<template>
  <ModulePage
    icon="Timer"
    title="Background Jobs"
    desc="@wefterjs/background"
    info="Jobs run on a timer, when something happens, or once when the phone is ready, even while the app is closed. The system picks the moment: Android usually within minutes of the time you ask for, iOS when it expects you to need it. Requests go to the demo backend (pnpm api)."
  >
    <div v-if="status" class="flex flex-wrap gap-2 text-xs">
      <span
        class="px-3 py-1.5 bg-surface border border-border-subtle rounded-xl text-text-secondary"
      >
        Background work: <b>{{ status.state }}</b> {{ status.reason }}
      </span>
      <span
        class="px-3 py-1.5 bg-surface border border-border-subtle rounded-xl text-text-secondary"
      >
        Script: <b>{{ status.hasScript ? 'bundled' : 'missing' }}</b>
      </span>
    </div>

    <div
      v-for="group in groups"
      :key="group.title"
      class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3"
    >
      <div>
        <h3 class="text-sm font-bold text-text-primary m-0">{{ group.title }}</h3>
        <p class="text-xs text-text-tertiary m-0">{{ group.desc }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="action in group.actions"
          :key="action.label"
          class="px-3 py-2 bg-accent-subtle hover:bg-accent/20 text-accent font-bold text-xs rounded-xl transition-colors cursor-pointer"
          @click="perform(action)"
        >
          {{ action.label }}
        </button>
      </div>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-text-primary m-0">Jobs ({{ jobs.length }})</h3>
        <button
          class="px-3 py-1.5 bg-surface-raised hover:bg-danger-bg text-danger-text font-bold text-xs rounded-xl cursor-pointer"
          @click="perform({ label: 'cancelAll()', run: () => Background.cancelAll() })"
        >
          Cancel all
        </button>
      </div>
      <p v-if="jobs.length === 0" class="text-xs text-text-tertiary m-0">No jobs yet.</p>
      <div
        v-for="job in jobs"
        :key="job.id"
        class="p-3 bg-surface-raised border border-border-subtle rounded-xl flex flex-col gap-2"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-mono font-bold text-text-primary break-all">{{ job.id }}</span>
          <span class="text-[11px] text-text-tertiary shrink-0">{{ job.state }}</span>
        </div>
        <span class="text-[11px] text-text-secondary">{{ describe(job) }}</span>
        <div class="flex gap-2">
          <button
            class="px-3 py-1.5 bg-accent-subtle text-accent font-bold text-xs rounded-lg cursor-pointer"
            @click="perform({ label: `run('${job.id}')`, run: () => Background.run(job.id) })"
          >
            Run now
          </button>
          <button
            class="px-3 py-1.5 bg-surface text-danger-text font-bold text-xs rounded-lg cursor-pointer"
            @click="perform({ label: `cancel('${job.id}')`, run: () => Background.cancel(job.id) })"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>

    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-text-primary m-0">Last runs</h3>
        <button
          v-if="runs.length > 0"
          class="px-3 py-1.5 bg-surface-raised hover:bg-danger-bg text-danger-text font-bold text-xs rounded-xl cursor-pointer"
          @click="clearRuns"
        >
          Clear all
        </button>
      </div>
      <p v-if="runs.length === 0" class="text-xs text-text-tertiary m-0">Nothing has run yet.</p>
      <div
        v-for="run in runs"
        :key="run.runId + run.attempt"
        class="flex items-start gap-2 text-xs"
      >
        <Icons
          :name="run.ok ? 'CircleCheck' : run.willRetry ? 'RotateCw' : 'CircleX'"
          :size="14"
          class="shrink-0 mt-0.5"
          :class="run.ok ? 'text-success' : 'text-danger-text'"
        />
        <span class="text-text-secondary break-all">
          <b>{{ run.jobId }}</b> · {{ run.trigger }} · try {{ run.attempt }} ·
          {{ time(run.finishedAt) }} · {{ run.finishedAt - run.startedAt }} ms
          <template v-if="run.error"> · {{ run.error.code }}: {{ run.error.message }}</template>
          <template v-if="run.status"> · HTTP {{ run.status }}</template>
        </span>
      </div>
    </div>

    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/**
 * Demo of `@wefterjs/background`: adds each kind of job, and lists the jobs and their last runs. The tasks are in
 * `src/background.ts`.
 */

import { onMounted, onUnmounted, ref } from 'vue'
import {
  Background,
  onBackgroundLog,
  onJobFinished,
  onTaskEvent,
  type BackgroundStatus,
  type JobInfo,
  type JobRun,
} from '@wefterjs/background'
import { SecureStorage } from '@wefterjs/secure-storage'
import { Storage } from '@wefterjs/storage'
import ModulePage from '@/components/common/ModulePage.vue'
import Icons from '@/components/common/Icons.vue'
import ShowcaseConsole, { type LogItem } from '@/components/showcase/ShowcaseConsole.vue'
import { apiUrl } from '@/config/api'
import { FEED_KEY, VISITS_KEY } from '@/config/background'

/** A button: its label and what it does. */
interface Action {
  label: string
  run: () => Promise<unknown>
}

const TOKEN_KEY = 'background.token'

const status = ref<BackgroundStatus | null>(null)
const jobs = ref<JobInfo[]>([])
const runs = ref<JobRun[]>([])
const clearedAt = ref(0)
const logs = ref<LogItem[]>([])

function clearRuns() {
  clearedAt.value = Date.now()
  runs.value = []
}

const groups: Array<{ title: string; desc: string; actions: Action[] }> = [
  {
    title: 'On a timer',
    desc: 'Runs soon, then every 15 minutes at the earliest.',
    actions: [
      {
        label: 'Refresh the feed',
        run: () =>
          Background.schedule({
            id: 'refresh-feed',
            when: { every: '15m' },
            needs: { network: 'any' },
            run: { task: 'refreshFeed', data: { apiUrl: apiUrl('').replace(/\/+$/, '') } },
          }),
      },
      { label: 'Show the stored feed', run: () => Storage.get({ key: FEED_KEY }) },
    ],
  },
  {
    title: 'When something happens',
    desc: 'The phone or the app does something, or you trigger an event of your own.',
    actions: [
      { label: 'Count opening', run: () => countVisits('appForeground') },
      { label: 'Count leaving', run: () => countVisits('appBackground') },
      { label: 'Count phone starts', run: () => countVisits('boot') },
      { label: 'Show the counts', run: () => Storage.get({ key: VISITS_KEY }) },
      {
        label: 'Inspect on "orderPaid"',
        run: () =>
          Background.schedule({
            id: 'inspect-order',
            when: { on: 'orderPaid' },
            run: { task: 'inspect', data: { from: 'job' } },
          }),
      },
      { label: 'Trigger "orderPaid"', run: () => Background.trigger('orderPaid', { order: 42 }) },
    ],
  },
  {
    title: 'Once',
    desc: 'Switch to flight mode or close the app before these end: they finish later.',
    actions: [
      {
        label: 'Send a message with a secret token',
        run: async () => {
          await SecureStorage.set({
            key: TOKEN_KEY,
            value: 'demo-token',
            availableInBackground: true,
          })
          return Background.enqueue({
            run: {
              request: {
                url: apiUrl('jobs/inbox'),
                method: 'POST',
                headers: { Authorization: { secret: TOKEN_KEY, prefix: 'Bearer ' } },
                body: { text: 'Hello from the background', at: new Date().toISOString() },
              },
            },
          })
        },
      },
      {
        label: 'Send to a server that fails twice',
        run: () =>
          Background.enqueue({
            run: {
              request: { url: apiUrl(`jobs/flaky?key=${Date.now()}&fail=2`), method: 'POST' },
            },
            retry: { attempts: 5, delay: '10s' },
          }),
      },
      {
        label: 'Work for 10 seconds',
        run: () =>
          Background.enqueue({
            id: 'slow',
            run: { task: 'slowWork', data: { steps: 10, stepMs: 1000 } },
          }),
      },
      {
        label: 'Work past its time limit',
        run: () =>
          Background.enqueue({
            id: 'too-slow',
            run: { task: 'slowWork', data: { steps: 60, stepMs: 5000 } },
            timeout: '3s',
            retry: { attempts: 1 },
          }),
      },
      {
        label: 'Fail twice, then work',
        run: () =>
          Background.enqueue({ id: 'fails', run: { task: 'fails' }, retry: { delay: '10s' } }),
      },
      {
        label: 'Fail for good',
        run: () => Background.enqueue({ run: { task: 'fails', data: { final: true } } }),
      },
      {
        label: 'Store a value in a minute',
        run: () =>
          Background.enqueue({
            id: 'store-later',
            after: '1m',
            run: {
              plugin: 'storage',
              method: 'set',
              payload: { key: 'background.note', value: '"Stored with no code of yours"' },
            },
          }),
      },
    ],
  },
]

/** Counts how often `event` happens. */
function countVisits(event: 'appForeground' | 'appBackground' | 'boot') {
  return Background.schedule({
    id: `count-${event}`,
    when: { on: event },
    run: { task: 'countVisit' },
  })
}

/** Runs an action, logs its result and refreshes the lists. */
async function perform(action: Action) {
  try {
    log(action.label, 'success', (await action.run()) ?? null)
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    log(action.label, 'error', { code, message: message ?? String(error) })
  }
  await refresh()
}

/** Adds an entry to the result log. */
function log(method: string, result: 'success' | 'error', data: unknown) {
  logs.value.unshift({ method, status: result, data, timestamp: new Date().toLocaleTimeString() })
}

/** Reads the jobs, the last runs and the status. */
async function refresh() {
  try {
    ;[jobs.value, runs.value, status.value] = await Promise.all([
      Background.list(),
      Background.history().then((all) =>
        all.filter((r) => r.finishedAt > clearedAt.value).slice(0, 15),
      ),
      Background.getStatus(),
    ])
  } catch (error) {
    log('list()', 'error', { message: String(error) })
  }
}

function time(at: number) {
  return new Date(at).toLocaleTimeString()
}

/** One line about when a job runs. */
function describe(job: JobInfo) {
  const kind =
    job.kind === 'every'
      ? `every ${Math.round((job.every ?? 0) / 60_000)} min`
      : job.kind === 'event'
        ? `on ${job.event}`
        : 'once'
  const next = job.nextRunAt ? ` · next from ${time(job.nextRunAt)}` : ''
  const last = job.lastRun ? ` · last ${job.lastRun.ok ? 'worked' : 'failed'}` : ''
  return kind + next + last
}

const subscriptions = [
  onJobFinished((run) => {
    log(`${run.jobId} finished`, run.ok ? 'success' : 'error', run)
    void refresh()
  }),
  onTaskEvent('progress', (progress) => log('slowWork progress', 'success', progress)),
  onBackgroundLog((line) => log(`console.${line.level} in ${line.jobId}`, 'success', line.message)),
]

onMounted(refresh)
onUnmounted(() => subscriptions.forEach((subscription) => subscription.remove()))
</script>
