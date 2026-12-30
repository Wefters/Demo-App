/**
 * What every page of the demo shares about notifications: the buttons and the Android channel, set at each start,
 * and the last taps, for the Notifications and Push pages. A tap's `link` is opened by `deep-links.ts`.
 */

import { reactive } from 'vue'
import {
  Notifications,
  onNotificationAction,
  onNotificationReceived,
  onNotificationTap,
} from '@wefterjs/notifications'

/** Something the user or the phone did with a notification. */
export interface NotificationLogEntry {
  kind: 'tap' | 'action' | 'received'
  event: unknown
  at: string
}

/** The last of them, newest first. */
export const notificationLog = reactive<NotificationLogEntry[]>([])

function add(kind: NotificationLogEntry['kind'], event: unknown) {
  notificationLog.unshift({ kind, event, at: new Date().toLocaleTimeString() })
  notificationLog.splice(20)
}

/** Call once at start, inside the app only. */
export async function installNotifications(): Promise<void> {
  onNotificationTap((event) => add('tap', event))
  onNotificationAction((event) => add('action', event))
  onNotificationReceived((event) => add('received', event))
  await Notifications.createChannel({
    id: 'orders',
    name: 'Orders',
    description: 'When something about an order changes',
    importance: 'high',
  })
  await Notifications.setActions([
    {
      id: 'message',
      actions: [
        { id: 'reply', title: 'Reply', input: { placeholder: 'Message' } },
        { id: 'later', title: 'Later' },
        { id: 'open', title: 'Open', opensApp: true },
      ],
    },
  ])
}
