<template>
  <ModulePage
    icon="Bell"
    title="Notifications"
    desc="@wefterjs/notifications"
    info="Notifications the app shows itself, now or later, with buttons. Leave or close the app before a scheduled one arrives to see it work without the app. Taps of push messages arrive here too."
  >
    <div class="flex flex-wrap gap-2 text-xs">
      <span
        class="px-3 py-1.5 bg-surface border border-border-subtle rounded-xl text-text-secondary"
      >
        Permission: <b>{{ permission }}</b>
      </span>
      <span
        class="px-3 py-1.5 bg-surface border border-border-subtle rounded-xl text-text-secondary"
      >
        Exact times: <b>{{ canBeExact ? 'allowed' : 'not allowed' }}</b>
      </span>
    </div>

    <ActionGroups :groups="groups" @perform="perform" />

    <div
      v-for="list in lists"
      :key="list.title"
      class="p-4 bg-surface border border-border-subtle rounded-2xl flex flex-col gap-2"
    >
      <h3 class="text-sm font-bold text-text-primary m-0">
        {{ list.title }} ({{ list.items.length }})
      </h3>
      <div
        v-for="item in list.items"
        :key="item.id"
        class="flex items-center justify-between gap-2 text-xs"
      >
        <span class="text-text-secondary break-all">
          <b>{{ item.title }}</b> · {{ item.id }} · {{ item.note }}
        </span>
        <button
          class="px-3 py-1.5 bg-surface-raised text-danger-text font-bold rounded-lg cursor-pointer shrink-0"
          @click="perform({ label: `${list.verb}('${item.id}')`, run: () => list.remove(item.id) })"
        >
          {{ list.verb }}
        </button>
      </div>
    </div>

    <NotificationLog />
    <ShowcaseConsole :logs="logs" @clear="logs = []" />
  </ModulePage>
</template>

<script setup lang="ts">
/** Demo of `@wefterjs/notifications`. The buttons and the channel are set in `src/core/notifications.ts`. */

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Background } from '@wefterjs/background'
import {
  Notifications,
  onNotificationReceived,
  type ScheduledNotificationInfo,
  type ShownNotification,
} from '@wefterjs/notifications'
import ModulePage from '@/components/common/ModulePage.vue'
import ActionGroups from '@/components/showcase/ActionGroups.vue'
import NotificationLog from '@/components/showcase/NotificationLog.vue'
import ShowcaseConsole from '@/components/showcase/ShowcaseConsole.vue'
import { useActions, type ActionGroup } from '@/components/showcase/actions'
import { apiUrl } from '@/config/api'

const permission = ref('…')
const canBeExact = ref(false)
const scheduled = ref<ScheduledNotificationInfo[]>([])
const shown = ref<ShownNotification[]>([])
const { logs, perform } = useActions(refresh)

const lists = computed(() => [
  {
    title: 'Scheduled',
    verb: 'cancel',
    remove: (id: string) => Notifications.cancel([id]),
    items: scheduled.value.map((item) => ({
      id: item.id,
      title: item.title,
      note: `${new Date(item.nextAt).toLocaleString()} · ${item.repeat ? 'repeats · ' : ''}${item.state}`,
    })),
  },
  {
    title: 'On screen',
    verb: 'dismiss',
    remove: (id: string) => Notifications.dismiss([id]),
    items: shown.value.map((item) => ({ id: item.id, title: item.title, note: item.source })),
  },
])

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000)

const groups: ActionGroup[] = [
  {
    title: 'Permission',
    desc: 'The user is asked once. After a "no", only the settings can change it.',
    actions: [
      { label: 'Ask', run: () => Notifications.requestPermissions() },
      { label: 'Open settings', run: () => Notifications.openSettings() },
      { label: 'Exact alarms (Android)', run: () => Notifications.openSettings('exactAlarms') },
    ],
  },
  {
    title: 'Show now',
    desc: 'A tap opens the page in "link".',
    actions: [
      {
        label: 'Order shipped',
        run: () =>
          Notifications.show({
            id: 'order-5',
            title: 'Order shipped',
            body: 'Arriving Tuesday',
            channel: 'orders',
            link: '/storage',
            data: { orderId: 5 },
          }),
      },
      {
        label: 'With buttons',
        run: () =>
          Notifications.show({
            id: 'chat-1',
            title: 'Ann',
            body: 'Are you coming tonight?',
            actions: 'message',
            link: '/notifications',
            data: { chat: 1 },
          }),
      },
      {
        label: 'With a picture',
        run: () =>
          Notifications.show({
            title: 'Your parcel',
            body: 'Left at the front door',
            image: '/notification.png',
          }),
      },
      {
        label: 'Three in a group',
        run: async () => {
          for (const n of [1, 2, 3]) {
            await Notifications.show({ id: `mail-${n}`, title: `Mail ${n}`, group: 'mail' })
          }
        },
      },
      {
        label: 'Only an event while open',
        run: () => Notifications.show({ title: 'Quiet', foreground: 'silent' }),
      },
    ],
  },
  {
    title: 'Later',
    desc: 'Android shows them about then, unless they are exact.',
    actions: [
      {
        label: 'In 10 seconds',
        run: () =>
          Notifications.schedule({
            id: 'soon',
            title: 'Ten seconds later',
            at: inSeconds(10),
            link: '/notifications',
          }),
      },
      {
        label: 'In 10 seconds, exactly',
        run: () =>
          Notifications.schedule({
            id: 'exact',
            title: 'Exactly ten seconds later',
            at: inSeconds(10),
            exact: true,
          }),
      },
      {
        label: 'Every weekday at 10:00',
        run: () =>
          Notifications.schedule({
            id: 'water',
            title: 'Drink water',
            repeat: { hour: 10, minute: 0, weekdays: [1, 2, 3, 4, 5] },
          }),
      },
      {
        label: 'Seventy at once',
        run: async () => {
          for (let n = 1; n <= 70; n++) {
            const at = inSeconds(3600 + n * 60)
            await Notifications.schedule({ id: `many-${n}`, title: `Number ${n}`, at })
          }
        },
      },
      {
        label: 'Cancel all',
        run: () => Notifications.cancel(scheduled.value.map((item) => item.id)),
      },
    ],
  },
  {
    title: 'Answers without opening the app',
    desc: 'With this job, "Reply" and "Later" go to the demo backend (pnpm api). Without it, they come to this page.',
    actions: [
      {
        label: 'Send answers in the background',
        run: () =>
          Background.schedule({
            id: 'send-reply',
            when: { on: 'notificationAction' },
            run: { task: 'sendReply', data: { apiUrl: apiUrl('') } },
          }),
      },
      { label: 'Give answers to the page', run: () => Background.cancel('send-reply') },
    ],
  },
  {
    title: 'Number on the icon (iOS)',
    desc: 'Android has no number of the app itself.',
    actions: [
      { label: 'Set 3', run: () => Notifications.setBadge(3) },
      { label: 'Remove', run: () => Notifications.setBadge(0) },
    ],
  },
]

async function refresh() {
  ;[permission.value, canBeExact.value, scheduled.value, shown.value] = await Promise.all([
    Notifications.checkPermissions(),
    Notifications.canScheduleExact(),
    Notifications.getScheduled(),
    Notifications.getShown(),
  ])
}

/** The user may have changed something in the settings, or notifications arrived meanwhile. */
const onVisible = () => {
  if (document.visibilityState === 'visible') void refresh().catch(() => {})
}
const received = onNotificationReceived(onVisible)

onMounted(() => {
  document.addEventListener('visibilitychange', onVisible)
  onVisible()
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisible)
  received.remove()
})
</script>
