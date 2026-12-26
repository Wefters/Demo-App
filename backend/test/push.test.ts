import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { createServer as createHttp2Server, type Http2Server } from 'node:http2'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app.ts'
import { ApnsSender } from '../src/push/apns.ts'
import { FcmSender } from '../src/push/fcm.ts'
import { toApns, toFcm, type PushDevice } from '../src/push/message.ts'

const pem = { type: 'pkcs8', format: 'pem' } as const
const spki = { type: 'spki', format: 'pem' } as const
const ec = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
  privateKeyEncoding: pem,
  publicKeyEncoding: spki,
})
const rsa = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: pem,
  publicKeyEncoding: spki,
})

const iphone: PushDevice = {
  provider: 'apns',
  target: 'aa11',
  environment: 'sandbox',
  appId: 'com.example.app',
}
const android: PushDevice = { provider: 'fcm', target: 'fid-1', appId: 'com.example.app' }

/** The two parts of a JWT, after checking its signature. */
function readJwt(token: string, key: string, dsaEncoding?: 'ieee-p1363') {
  const [head, claims, signature] = token.split('.') as [string, string, string]
  const isValid = verify(
    'sha256',
    Buffer.from(`${head}.${claims}`),
    { key: createPublicKey(key), dsaEncoding },
    Buffer.from(signature, 'base64url'),
  )
  assert.ok(isValid, 'the signature is right')
  const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString())
  return { head: decode(head), claims: decode(claims) }
}

const port = (server: { address(): unknown }) => (server.address() as AddressInfo).port
const listen = (server: Server | Http2Server) =>
  new Promise<void>((resolve) => void server.listen(0, '127.0.0.1', () => resolve()))

describe('message forms', () => {
  it('builds a visible message for Apple', () => {
    const { headers, body } = toApns(
      {
        id: 'o5',
        title: 'Shipped',
        body: 'Tuesday',
        link: '/orders/5',
        data: { n: 5 },
        actions: 'message',
        group: 'o',
        badge: 2,
        ttl: 60,
      },
      'com.example.app',
      1_000_000,
    )
    assert.deepEqual(headers, {
      'apns-topic': 'com.example.app',
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': '1060',
      'apns-collapse-id': 'o5',
    })
    assert.deepEqual(body, {
      aps: {
        alert: { title: 'Shipped', body: 'Tuesday' },
        sound: 'default',
        badge: 2,
        category: 'message',
        'thread-id': 'o',
      },
      wefter: { id: 'o5', link: '/orders/5', data: { n: 5 } },
    })
  })

  it('builds a silent message for Apple the way it asks', () => {
    const { headers, body } = toApns({ data: { sync: true } }, 'com.example.app')
    assert.equal(headers['apns-push-type'], 'background')
    assert.equal(headers['apns-priority'], '5')
    assert.deepEqual(body.aps, { 'content-available': 1 })
  })

  it('lets Firebase show a plain message', () => {
    const { message } = toFcm(
      { id: 'o5', title: 'Shipped', link: '/orders/5', channel: 'orders' },
      'fid-1',
    )
    assert.equal(message.fid, 'fid-1')
    assert.deepEqual(message.notification, { title: 'Shipped' })
    assert.deepEqual(message.android, {
      priority: 'HIGH',
      ttl: '86400s',
      notification: { channel_id: 'orders', tag: 'o5' },
    })
    assert.deepEqual(JSON.parse(message.data.wefter), { id: 'o5', link: '/orders/5' })
  })

  it('leaves messages with buttons to the app, and silent ones too', () => {
    const buttons = toFcm({ title: 'Ann', body: 'Hi', actions: 'message' }, 'fid-1').message
    assert.equal('notification' in buttons, false)
    assert.deepEqual(JSON.parse(buttons.data.wefter), {
      title: 'Ann',
      body: 'Hi',
      actions: 'message',
    })

    const silent = toFcm({ data: { n: 1 } }, 'fid-1').message
    assert.equal('notification' in silent, false)
    assert.equal(silent.android.priority, 'NORMAL')
  })
})

describe('sending through Apple', () => {
  let server: Http2Server
  let sender: ApnsSender
  const requests: { headers: Record<string, unknown>; body: any }[] = []
  let answer: { status: number; body?: object } = { status: 200 }
  let connections = 0

  before(async () => {
    server = createHttp2Server()
    server.on('session', () => connections++)
    server.on('stream', (stream, headers) => {
      let text = ''
      stream.on('data', (chunk) => (text += chunk))
      stream.on('end', () => {
        requests.push({ headers, body: JSON.parse(text) })
        stream.respond({ ':status': answer.status, 'apns-id': 'id-1' })
        stream.end(answer.body ? JSON.stringify(answer.body) : undefined)
      })
    })
    await listen(server)
    const host = `http://127.0.0.1:${port(server)}`
    sender = new ApnsSender({
      key: ec.privateKey,
      keyId: 'KEY1',
      teamId: 'TEAM1',
      hosts: { sandbox: host, production: host },
    })
  })
  after(() => {
    sender.close()
    server.close()
  })

  it('signs in with the key and uses one connection and token for all messages', async () => {
    assert.deepEqual(await sender.send(iphone, { title: 'Hi' }), { ok: true, id: 'id-1' })
    await Promise.all([
      sender.send(iphone, { title: 'Two' }),
      sender.send(iphone, { title: 'Three' }),
    ])
    const [first] = requests
    assert.equal(first!.headers[':method'], 'POST')
    assert.equal(first!.headers[':path'], '/3/device/aa11')
    assert.equal(first!.headers['apns-topic'], 'com.example.app')
    assert.equal(first!.body.aps.alert.title, 'Hi')
    const token = String(first!.headers.authorization).replace('bearer ', '')
    const { head, claims } = readJwt(token, ec.publicKey, 'ieee-p1363')
    assert.deepEqual(head, { alg: 'ES256', kid: 'KEY1' })
    assert.equal(claims.iss, 'TEAM1')
    assert.ok(Math.abs(claims.iat - Date.now() / 1000) < 5)
    assert.equal(new Set(requests.map((r) => r.headers.authorization)).size, 1)
    assert.equal(connections, 1)
  })

  it('says when a phone is gone, and when only the message failed', async () => {
    answer = { status: 410, body: { reason: 'Unregistered' } }
    assert.deepEqual(await sender.send(iphone, { title: 'Hi' }), {
      ok: false,
      status: 410,
      reason: 'Unregistered',
      gone: true,
    })
    answer = { status: 429, body: { reason: 'TooManyRequests' } }
    assert.deepEqual(await sender.send(iphone, { title: 'Hi' }), {
      ok: false,
      status: 429,
      reason: 'TooManyRequests',
      gone: false,
    })
    answer = { status: 200 }
  })

  it('rejects when Apple cannot be reached', async () => {
    const nobody = 'http://127.0.0.1:9'
    const offline = new ApnsSender({
      key: ec.privateKey,
      keyId: 'K',
      teamId: 'T',
      hosts: { sandbox: nobody, production: nobody },
    })
    await assert.rejects(offline.send(iphone, { title: 'Hi' }))
  })
})

describe('sending through Firebase', () => {
  let google: Server
  let sender: FcmSender
  let signIns = 0
  let assertion = ''
  const requests: { url: string; authorization: string; body: any }[] = []
  let answer: { status: number; body: object } = {
    status: 200,
    body: { name: 'projects/demo/messages/1' },
  }

  before(async () => {
    google = createServer((req, res) => {
      let text = ''
      req.on('data', (chunk) => (text += chunk))
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json')
        if (req.url === '/token') {
          signIns++
          assertion = new URLSearchParams(text).get('assertion') ?? ''
          res.end(JSON.stringify({ access_token: `token-${signIns}`, expires_in: 3600 }))
          return
        }
        requests.push({
          url: req.url!,
          authorization: String(req.headers.authorization),
          body: JSON.parse(text),
        })
        res.statusCode = answer.status
        res.end(JSON.stringify(answer.body))
      })
    })
    await listen(google)
    const host = `http://127.0.0.1:${port(google)}`
    const account = {
      project_id: 'demo',
      client_email: 'push@demo',
      private_key: rsa.privateKey,
      token_uri: `${host}/token`,
    }
    sender = new FcmSender(account, host)
  })
  after(() => void google.close())

  it('signs in once and sends', async () => {
    assert.deepEqual(await sender.send(android, { title: 'Hi' }), {
      ok: true,
      id: 'projects/demo/messages/1',
    })
    await sender.send(android, { title: 'Two' })
    assert.equal(signIns, 1)
    const { claims } = readJwt(assertion, rsa.publicKey)
    assert.equal(claims.iss, 'push@demo')
    assert.equal(claims.scope, 'https://www.googleapis.com/auth/firebase.messaging')
    assert.equal(requests[0]!.url, '/v1/projects/demo/messages:send')
    assert.equal(requests[0]!.authorization, 'Bearer token-1')
    assert.equal(requests[0]!.body.message.fid, 'fid-1')
  })

  it('says when a phone is gone', async () => {
    const details = [
      { '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' },
    ]
    answer = {
      status: 404,
      body: { error: { status: 'NOT_FOUND', message: 'Not found', details } },
    }
    assert.deepEqual(await sender.send(android, { title: 'Hi' }), {
      ok: false,
      status: 404,
      reason: 'UNREGISTERED',
      gone: true,
    })
    answer = { status: 400, body: { error: { status: 'INVALID_ARGUMENT', message: 'Bad field' } } }
    assert.equal(((await sender.send(android, { title: 'Hi' })) as { gone: boolean }).gone, false)
  })
})

describe('push routes', () => {
  let server: Server
  let base: string
  const sent: string[] = []

  before(async () => {
    const fcm = {
      async send(device: PushDevice) {
        sent.push(device.target)
        return device.target === 'old'
          ? ({ ok: false, gone: true, status: 404, reason: 'UNREGISTERED' } as const)
          : ({ ok: true, id: '1' } as const)
      },
    }
    server = createApp({ log: false, pushSenders: { fcm, missing: ['iOS: a key'] } }).listen(
      0,
      '127.0.0.1',
    )
    await new Promise((resolve) => server.once('listening', resolve))
    base = `http://127.0.0.1:${port(server)}/api/push`
  })
  after(() => void server.close())

  const post = (path: string, body: unknown, method = 'POST') =>
    fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

  it('keeps phones, sends to them and forgets those that are gone', async () => {
    assert.equal((await post('/send', { message: { title: 'Hi' } })).status, 404)
    assert.equal(
      (await post('/devices', { provider: 'other', target: 'x', appId: 'a' })).status,
      400,
    )
    for (const target of ['new', 'old', 'new'])
      assert.equal((await post('/devices', { ...android, target })).status, 201)

    const { results } = (await (await post('/send', { message: { title: 'Hi' } })).json()) as any
    assert.deepEqual(results.map((r: any) => [r.target, r.ok]).sort(), [
      ['…new', true],
      ['…old', false],
    ])
    const state = (await (await fetch(base)).json()) as any
    assert.deepEqual(state, { apns: false, fcm: true, missing: ['iOS: a key'], devices: 1 })

    await post('/devices', iphone)
    const answer = (await (
      await post('/send', { message: { title: 'Hi' }, target: iphone.target })
    ).json()) as any
    assert.match(answer.results[0].reason, /No key yet/)
    assert.equal((await post('/devices', { target: 'new' }, 'DELETE')).status, 204)
    assert.deepEqual(
      sent,
      ['old', 'new'].sort((a, b) => sent.indexOf(a) - sent.indexOf(b)),
    )
  })

  it('can wait before sending', async () => {
    await post('/devices', android)
    const response = await post('/send', {
      message: { title: 'Hi' },
      target: android.target,
      delay: 0.05,
    })
    assert.equal(response.status, 202)
    await new Promise((resolve) => setTimeout(resolve, 150))
    assert.equal(sent.at(-1), 'fid-1')
  })
})
