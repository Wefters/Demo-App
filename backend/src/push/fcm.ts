/**
 * Sends messages through Firebase Cloud Messaging (HTTP v1) with nothing but Node: a service account signs in for
 * an access token, which is used for an hour.
 */

import { sign } from 'node:crypto'
import { toFcm, type PushDevice, type PushMessage, type PushResult } from './message.ts'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TIMEOUT_MS = 15_000

/** The fields of a service account file that are used. */
export interface ServiceAccount {
  project_id: string
  client_email: string
  private_key: string
  token_uri: string
}

/** Firebase's answer to a message. */
interface FcmAnswer {
  name?: string
  error?: { status?: string; message?: string; details?: { errorCode?: string }[] }
}

export class FcmSender {
  private readonly account: ServiceAccount
  private readonly host: string
  private token: { value: string; until: number } | null = null

  /** `host` is another server, for tests. */
  constructor(account: ServiceAccount, host = 'https://fcm.googleapis.com') {
    this.account = account
    this.host = host
  }

  /** Sends a message. Rejects when Google can't be reached or refuses the service account. */
  async send(device: PushDevice, message: PushMessage): Promise<PushResult> {
    const response = await fetch(
      `${this.host}/v1/projects/${this.account.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await this.accessToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toFcm(message, device.target)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    )
    const answer = (await response.json().catch(() => ({}))) as FcmAnswer
    if (response.ok) return { ok: true, id: answer.name ?? '' }
    if (response.status === 401) this.token = null
    const code = answer.error?.details?.find((detail) => detail.errorCode)?.errorCode
    return {
      ok: false,
      status: response.status,
      reason: code ?? answer.error?.message ?? `HTTP ${response.status}`,
      gone: code === 'UNREGISTERED',
    }
  }

  /** Signs in with a JWT (RS256) and keeps the access token until a minute before it ends. */
  private async accessToken(): Promise<string> {
    if (this.token && Date.now() < this.token.until) return this.token.value
    const now = Math.floor(Date.now() / 1000)
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const head = encode({ alg: 'RS256', typ: 'JWT' })
    const claims = encode({
      iss: this.account.client_email,
      scope: SCOPE,
      aud: this.account.token_uri,
      iat: now,
      exp: now + 3600,
    })
    const signature = sign('sha256', Buffer.from(`${head}.${claims}`), this.account.private_key)
    const response = await fetch(this.account.token_uri, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${head}.${claims}.${signature.toString('base64url')}`,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok)
      throw new Error(`Google refused the service account (HTTP ${response.status}).`)
    const { access_token, expires_in } = (await response.json()) as {
      access_token: string
      expires_in: number
    }
    this.token = { value: access_token, until: Date.now() + (expires_in - 60) * 1000 }
    return access_token
  }
}
