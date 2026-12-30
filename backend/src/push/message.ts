/**
 * One message, and the form Apple and Firebase want it in. Everything the app reads itself goes into a part named
 * `wefter`, which `@wefterjs/notifications` and `@wefterjs/push-notification` understand on both platforms.
 */

/** A message to a phone. Without a title and body it is silent: it wakes the app and shows nothing. */
export interface PushMessage {
  title?: string
  body?: string
  /** The page a tap opens, such as `/orders/5`. */
  link?: string
  /** Values for the app. */
  data?: Record<string, unknown>
  /** The id of buttons the app set with `Notifications.setActions`. */
  actions?: string
  /** A newer message with the same id replaces the older one on the phone. */
  id?: string
  /** Android: the notification channel. */
  channel?: string
  /** Photo URL or app asset path (e.g. `/notification.png`). */
  image?: string
  /** Whether to play a sound (default: true). */
  sound?: boolean
  /** Stacks messages of one conversation or order. */
  group?: string
  /** iOS: the number on the app icon. */
  badge?: number
  /** How long the services keep trying to reach a phone that is off, in seconds. Default: a day. */
  ttl?: number
}

/** Where a message goes, as `Push.register()` returned it, with the app's own id. */
export interface PushDevice {
  provider: 'apns' | 'fcm'
  target: string
  environment?: 'sandbox' | 'production'
  /** The bundle id on iOS, which Apple calls the topic. */
  appId: string
}

/** What became of a message. `gone`: the phone no longer has the app, so forget the address. */
export type PushResult =
  { ok: true; id: string } | { ok: false; gone: boolean; status: number; reason: string }

const DAY = 24 * 60 * 60

/** Whether a message shows nothing. */
export const isSilent = (message: PushMessage): boolean => !message.title && !message.body

/** Leaves out what isn't set. */
function defined<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>
}

/** The headers and body Apple wants. `now` is in milliseconds. */
export function toApns(message: PushMessage, topic: string, now = Date.now()) {
  const silent = isSilent(message)
  return {
    headers: defined({
      'apns-topic': topic,
      'apns-push-type': silent ? 'background' : 'alert',
      // Apple refuses silent messages with a higher priority.
      'apns-priority': silent ? '5' : '10',
      'apns-expiration': String(Math.floor(now / 1000) + (message.ttl ?? DAY)),
      // It also becomes the notification's id on the phone. Apple allows 64 bytes.
      'apns-collapse-id':
        message.id && Buffer.byteLength(message.id) <= 64 ? message.id : undefined,
    }) as Record<string, string>,
    body: {
      aps: silent
        ? { 'content-available': 1 }
        : defined({
            alert: defined({ title: message.title, body: message.body }),
            sound: message.sound === false ? undefined : 'default',
            badge: message.badge,
            category: message.actions,
            'thread-id': message.group,
            ...(message.image ? { 'mutable-content': 1 } : {}),
          }),
      wefter: defined({ id: message.id, link: message.link, data: message.data, image: message.image }),
    },
  }
}

/**
 * The message Firebase wants. It shows a plain message itself, which works best while the app is closed. It can't
 * draw buttons or groups, so those go as data only and the app draws them.
 */
export function toFcm(message: PushMessage, installationId: string) {
  const silent = isSilent(message)
  const drawnByApp =
    message.actions !== undefined ||
    message.group !== undefined ||
    message.image !== undefined ||
    message.sound !== undefined
  const own = defined({
    id: message.id,
    link: message.link,
    data: message.data,
    ...(drawnByApp && !silent
      ? {
          title: message.title,
          body: message.body,
          actions: message.actions,
          group: message.group,
          channel: message.channel,
          image: message.image,
          sound: message.sound,
        }
      : {}),
  })
  return {
    message: {
      fid: installationId,
      ...(silent || drawnByApp
        ? {}
        : { notification: defined({ title: message.title, body: message.body }) }),
      // Firebase only takes text.
      data: { wefter: JSON.stringify(own) },
      android: {
        // Google lowers the priority of apps whose urgent messages show nothing.
        priority: silent ? 'NORMAL' : 'HIGH',
        ttl: `${message.ttl ?? DAY}s`,
        ...(silent || drawnByApp
          ? {}
          : { notification: defined({ channel_id: message.channel, tag: message.id }) }),
      },
    },
  }
}
