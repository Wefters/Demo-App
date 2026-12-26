/** Finds the push keys in `backend/secrets/` (see its README) and makes the senders they allow. */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ApnsSender } from './apns.ts'
import { FcmSender, type ServiceAccount } from './fcm.ts'
import type { PushDevice, PushMessage, PushResult } from './message.ts'

/** Sends through one service. */
export interface PushSender {
  send(device: PushDevice, message: PushMessage): Promise<PushResult>
}

/** The senders that are ready, and what the others need. */
export interface PushSenders {
  apns?: PushSender
  fcm?: PushSender
  missing: string[]
}

/** The Apple team id: `APNS_TEAM_ID`, or the one the app is signed with. */
function readTeamId(projectRoot: string): string | undefined {
  if (process.env.APNS_TEAM_ID) return process.env.APNS_TEAM_ID
  try {
    const config = JSON.parse(readFileSync(join(projectRoot, 'wefter.config.json'), 'utf-8')) as {
      signing?: { ios?: { teamId?: string } }
    }
    return config.signing?.ios?.teamId
  } catch {
    return undefined
  }
}

/** Reads the keys in `folder`. */
export function readPushSenders(folder: string, projectRoot: string): PushSenders {
  const senders: PushSenders = { missing: [] }
  const files = existsSync(folder) ? readdirSync(folder) : []

  const keyFile = files.find((file) => /^AuthKey_\w+\.p8$/.test(file))
  const teamId = readTeamId(projectRoot)
  if (!keyFile)
    senders.missing.push('iOS: secrets/AuthKey_<key id>.p8 from the Apple Developer account')
  else if (!teamId)
    senders.missing.push('iOS: signing.ios.teamId in wefter.config.json, or APNS_TEAM_ID')
  else {
    const keyId = /^AuthKey_(\w+)\.p8$/.exec(keyFile)![1]!
    senders.apns = new ApnsSender({
      key: readFileSync(join(folder, keyFile), 'utf-8'),
      keyId,
      teamId,
    })
  }

  if (!files.includes('service-account.json')) {
    senders.missing.push('Android: secrets/service-account.json from the Firebase console')
  } else {
    const account = JSON.parse(
      readFileSync(join(folder, 'service-account.json'), 'utf-8'),
    ) as ServiceAccount
    senders.fcm = new FcmSender(account)
  }
  return senders
}
