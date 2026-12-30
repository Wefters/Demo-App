/**
 * Sends messages through Apple's push service (APNs) with nothing but Node: HTTP/2, and a token signed with the
 * `.p8` key.
 */

import { createPrivateKey, sign, type KeyObject } from 'node:crypto'
import { connect, constants, type ClientHttp2Session } from 'node:http2'
import { toApns, type PushDevice, type PushMessage, type PushResult } from './message.ts'

const HOSTS = {
  sandbox: 'https://api.sandbox.push.apple.com',
  production: 'https://api.push.apple.com',
}

/** Apple refuses tokens older than an hour, and new ones more often than every 20 minutes. */
const TOKEN_AGE_MS = 50 * 60_000
const TIMEOUT_MS = 15_000

export interface ApnsOptions {
  /** The contents of the `.p8` file. */
  key: string
  keyId: string
  teamId: string
  /** Other servers, for tests. */
  hosts?: typeof HOSTS
}

/** A connection to Apple, opened on first use and kept, as Apple asks. */
export class ApnsSender {
  private readonly options: ApnsOptions
  private readonly key: KeyObject
  private readonly sessions = new Map<string, ClientHttp2Session>()
  private token: { value: string; at: number } | null = null

  constructor(options: ApnsOptions) {
    this.options = options
    this.key = createPrivateKey(options.key)
  }

  /** Sends a message. Rejects only when Apple can't be reached. */
  async send(device: PushDevice, message: PushMessage): Promise<PushResult> {
    const { headers, body } = toApns(message, device.appId)
    const host = (this.options.hosts ?? HOSTS)[device.environment ?? 'production']
    const answer = await this.post(
      host,
      `/3/device/${encodeURIComponent(device.target)}`,
      headers,
      JSON.stringify(body),
    )
    if (answer.status === 200) return { ok: true, id: answer.id }
    const reason = answer.reason || `HTTP ${answer.status}`
    if (reason === 'ExpiredProviderToken') this.token = null
    // Only 410 is certain: a wrong server or bundle id gives a 400 for phones that are fine.
    return {
      ok: false,
      status: answer.status,
      reason,
      gone: answer.status === 410,
    }
  }

  /** Closes the connections. */
  close(): void {
    for (const session of this.sessions.values()) session.close()
    this.sessions.clear()
  }

  /** The signed token that proves who sends: a JWT with ES256. */
  private authorization(): string {
    const now = Date.now()
    if (!this.token || now - this.token.at > TOKEN_AGE_MS) {
      const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
      const head = encode({ alg: 'ES256', kid: this.options.keyId })
      const claims = encode({ iss: this.options.teamId, iat: Math.floor(now / 1000) })
      const signature = sign('sha256', Buffer.from(`${head}.${claims}`), {
        key: this.key,
        dsaEncoding: 'ieee-p1363',
      })
      this.token = { value: `${head}.${claims}.${signature.toString('base64url')}`, at: now }
    }
    return `bearer ${this.token.value}`
  }

  private session(host: string): ClientHttp2Session {
    const open = this.sessions.get(host)
    if (open && !open.closed && !open.destroyed) return open
    const session = connect(host)
    const forget = () => {
      if (this.sessions.get(host) === session) this.sessions.delete(host)
    }
    // The request that runs into it reports the error.
    session.on('error', forget)
    session.on('goaway', forget)
    session.on('close', forget)
    // An idle connection doesn't keep the server from stopping.
    session.unref()
    this.sessions.set(host, session)
    return session
  }

  private post(host: string, path: string, headers: Record<string, string>, body: string) {
    return new Promise<{ status: number; id: string; reason: string }>((resolve, reject) => {
      const session = this.session(host)
      session.ref()
      const request = session.request({
        [constants.HTTP2_HEADER_METHOD]: 'POST',
        [constants.HTTP2_HEADER_PATH]: path,
        authorization: this.authorization(),
        ...headers,
      })
      let status = 0
      let id = ''
      let text = ''
      request.setEncoding('utf8')
      request.setTimeout(TIMEOUT_MS, () => {
        request.close(constants.NGHTTP2_CANCEL)
        reject(new Error('Apple did not answer in time.'))
      })
      request.on('response', (answer) => {
        status = Number(answer[':status'])
        id = String(answer['apns-id'] ?? '')
      })
      request.on('data', (chunk: string) => (text += chunk))
      request.on('error', reject)
      request.on('close', () => {
        if (!session.destroyed) session.unref()
        if (status === 0) return reject(new Error('Apple closed the connection.'))
        resolve({ status, id, reason: reasonOf(text) })
      })
      request.end(body)
    })
  }
}

/** The `reason` in Apple's answer. */
function reasonOf(text: string): string {
  try {
    return String((JSON.parse(text) as { reason?: unknown }).reason ?? '')
  } catch {
    return ''
  }
}
