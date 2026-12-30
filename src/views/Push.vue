<template>
  <ModulePage
    icon="BellRing"
    title="Push Messages"
    desc="@wefterjs/push-notification"
    info="Turn push on, then let the demo backend (pnpm api) send this phone a message. It needs your own keys in backend/secrets, and on Android your own google-services.json; the README there says where to get them."
  >
    <div class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-2 text-xs">
      <span class="text-text-secondary break-all">
        This phone:
        <b>{{ target ? `${target.provider} ${target.environment ?? ''}` : 'not registered' }}</b>
        {{ target?.target }}
      </span>
      <span class="text-text-secondary">
        Backend: <b>{{ backend }}</b>
      </span>
    </div>

    <ActionGroups :groups="groups" @perform="perform" />

    <NotificationLog />
    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/** Demo of `@wefterjs/push-notification`, with the sender in `backend/src/push`. */

import { onMounted, onUnmounted, ref } from 'vue'
import { App } from '@wefterjs/app'
import { Background } from '@wefterjs/background'
import { Notifications } from '@wefterjs/notifications'
import { onPushMessage, onPushTarget, Push, type PushTarget } from '@wefterjs/push-notification'
import { Storage } from '@wefterjs/storage'
import ModulePage from '@/components/common/ModulePage.vue'
import ActionGroups from '@/components/showcase/ActionGroups.vue'
import NotificationLog from '@/components/showcase/NotificationLog.vue'
import ShowcaseConsole from '@/components/showcase/ShowcaseConsole.vue'
import { useActions, type ActionGroup } from '@/components/showcase/actions'
import { apiUrl } from '@/config/api'
import { SILENT_PUSH_KEY } from '@/config/background'

const target = ref<PushTarget | null>(null)
const backend = ref('…')
const { logs, log, perform } = useActions(readBackend)

/** Calls the backend and returns its answer. */
async function call(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(apiUrl(`push${path}`), {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const answer = response.status === 204 ? null : await response.json()
  if (!response.ok) throw new Error(answer?.message ?? `The backend answered ${response.status}`)
  return answer
}

/** Tells the backend where to send messages for this phone. */
async function saveTarget(next: PushTarget) {
  target.value = next
  const { id } = await App.getInfo()
  return call('/devices', 'POST', { ...next, appId: id })
}

/** Asks the backend to send this phone a message, in 5 seconds so there is time to close the app. */
function send(message: Record<string, unknown>, delay = 5) {
  if (!target.value) throw new Error('Turn push on first.')
  return call('/send', 'POST', { message, delay, target: target.value.target })
}

/** Ensures the high-importance `alerts` channel and `message` action buttons exist on the device. */
async function ensureShowcaseSetup() {
  await Notifications.createChannel({ id: 'alerts', name: 'Alerts', importance: 'high' })
  await Notifications.setActions([
    {
      id: 'message',
      actions: [
        { id: 'yes', title: 'Yes' },
        { id: 'no', title: 'No' },
      ],
    },
  ])
}

const groups: ActionGroup[] = [
  {
    title: 'This phone',
    desc: 'Push works without the permission too, but only silent messages arrive then.',
    actions: [
      {
        label: 'Allow and turn on',
        run: async () => {
          const permission = await Notifications.requestPermissions()
          const registered = await Push.register()
          await saveTarget(registered)
          return { permission, ...registered }
        },
      },
      {
        label: 'Turn on, silent while open',
        run: async () => saveTarget(await Push.register({ foreground: 'silent' })),
      },
      {
        label: 'Turn off',
        run: async () => {
          const old = target.value
          await Push.unregister()
          target.value = null
          if (old) await call('/devices', 'DELETE', { target: old.target })
        },
      },
    ],
  },
  {
    title: 'Send in 5 seconds',
    desc: 'Leave or close the app meanwhile. Uses a high-importance channel so alerts pop up on screen.',
    actions: [
      {
        label: 'Popup with photo & buttons',
        run: async () => {
          await ensureShowcaseSetup()
          return send({
            id: 'photo-order-42',
            title: 'Order #42 Ready',
            body: 'Tap to open or pick an action below.',
            channel: 'alerts',
            image: '/notification.png',
            actions: 'message',
            link: '/push',
            data: { orderId: 42, kind: 'photo-action' },
          })
        },
      },
      {
        label: 'Photo only',
        run: async () => {
          await ensureShowcaseSetup()
          return send({
            title: 'New Photo',
            body: 'Sent via push with /notification.png',
            channel: 'alerts',
            image: '/notification.png',
            link: '/notifications',
            data: { kind: 'photo' },
          })
        },
      },
      {
        label: 'Popup with buttons',
        run: async () => {
          await ensureShowcaseSetup()
          return send({
            title: 'Ann',
            body: 'Are you coming?',
            channel: 'alerts',
            actions: 'message',
            link: '/push',
            data: { orderId: 42 },
          })
        },
      },
      {
        label: 'Grouped thread (2)',
        run: async () => {
          await ensureShowcaseSetup()
          await send(
            {
              title: 'Ann',
              body: 'Hey, are you free?',
              channel: 'alerts',
              group: 'chat-ann',
              actions: 'message',
              link: '/push',
            },
            3,
          )
          return send(
            {
              title: 'Ann',
              body: 'Meeting starts in 10 minutes!',
              channel: 'alerts',
              group: 'chat-ann',
              actions: 'message',
              link: '/push',
            },
            5,
          )
        },
      },
      {
        label: 'Order shipped (replace by id)',
        run: async () => {
          await ensureShowcaseSetup()
          return send({
            id: 'order-5',
            title: 'Order shipped',
            body: 'Arriving Tuesday (tap opens /storage)',
            link: '/storage',
            data: { orderId: 5 },
            channel: 'alerts',
          })
        },
      },
      {
        label: 'Quiet banner (no sound)',
        run: async () => {
          await ensureShowcaseSetup()
          return send({
            title: 'Quiet update',
            body: 'Arrived with sound: false',
            channel: 'alerts',
            sound: false,
            link: '/push',
          })
        },
      },
      { label: 'Silent (data only)', run: () => send({ data: { sync: true } }) },
      { label: 'Now, while open', run: () => send({ title: 'Hello', body: 'The app is open', channel: 'alerts' }, 0) },
    ],
  },
  {
    title: 'Silent messages',
    desc: 'A job runs for each, even while the app is closed. iOS allows only a few an hour.',
    actions: [
      {
        label: 'Run a job for them',
        run: () =>
          Background.schedule({
            id: 'silent-push',
            when: { on: 'push' },
            run: { task: 'silentPush' },
          }),
      },
      { label: 'Show the last one', run: () => Storage.get({ key: SILENT_PUSH_KEY }) },
    ],
  },
]

async function readBackend() {
  try {
    const { apns, fcm, missing } = await call('')
    const ready = [apns && 'iOS', fcm && 'Android'].filter(Boolean).join(' and ')
    backend.value = [ready ? `can send to ${ready}.` : 'has no keys yet.', ...missing].join(' ')
  } catch (error) {
    backend.value = error instanceof Error ? error.message : String(error)
  }
}

const subscriptions = [
  onPushMessage((message) => log('onPushMessage', 'success', message)),
  onPushTarget((next) => {
    log('onPushTarget', 'success', next)
    void saveTarget(next).catch(() => {})
  }),
]

onMounted(readBackend)
onUnmounted(() => subscriptions.forEach((subscription) => subscription.remove()))
</script>
