#!/usr/bin/env node
// One live Belibayar sandbox round trip: a QRIS charge, a simulated payment and a status inquiry
// (docs/SETUP.md §5). Sandbox keys only; it prints field names and statuses, never keys or
// signatures. Run it the way the app calls out, IPv4 first (D121), from a whitelisted IP:
//   node --env-file=.env --dns-result-order=ipv4first --no-network-family-autoselection scripts/belibayar_sandbox_check.ts
import crypto from 'node:crypto'

type ApiAnswer = { success?: boolean; messages?: unknown; data?: Record<string, unknown> }

const key = process.env.BELIBAYAR_API_KEY ?? ''
const secret = process.env.BELIBAYAR_SECRET ?? ''
if (!key.startsWith('byr_test_')) {
  throw new Error('BELIBAYAR_API_KEY is not a sandbox key (byr_test_*); refusing to run')
}

const base = 'https://api.belibayar.id/direct/v1/sandbox'
function sign(body: string) {
  return crypto.createHmac('sha256', secret).update(body).digest('hex')
}
const reference = `UMC-SBX-${Date.now()}`

async function post(path: string, payload: object) {
  const body = JSON.stringify(payload)
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'X-Api-Key': key, 'X-Signature': sign(body), 'Content-Type': 'application/json' },
    body,
  })
  const json = (await response.json().catch(() => ({}))) as ApiAnswer
  return { http: response.status, json }
}

const charge = await post('/payment/charge', {
  reference,
  amount: 15000,
  pay_method: { method: 'qris' },
  static_qr: false,
  customer_name: 'Sandbox Test',
  customer_email: 'sandbox@pelanggan.umimaclean.id',
  expired_time: Math.floor(Date.now() / 1000) + 900,
})
const data = charge.json.data ?? {}
console.log('charge: HTTP', charge.http, 'success', charge.json.success)
if (!charge.json.success)
  console.log('charge message:', JSON.stringify(charge.json.messages ?? null))
console.log('charge data fields:', Object.keys(data).join(', '))
// D140: the QR is drawn from qr_content; qr_url is only a fallback link.
console.log('qr_content is an EMV string:', String(data.qr_content ?? '').startsWith('000201'))
console.log('qr_url present:', Boolean(data.qr_url), 'status:', data.status)

const simulate = await post('/payment/simulate', { reference, action: 'success' })
console.log('simulate: HTTP', simulate.http, 'success', simulate.json.success)

const timestamp = Math.floor(Date.now() / 1000).toString()
const inquiry = await fetch(`${base}/payment/status/${reference}`, {
  headers: { 'X-Api-Key': key, 'X-Timestamp': timestamp, 'X-Signature': sign(`:${timestamp}`) },
})
const inquiryJson = (await inquiry.json().catch(() => ({}))) as ApiAnswer
console.log(
  'inquiry: HTTP',
  inquiry.status,
  'success',
  inquiryJson.success,
  'status',
  inquiryJson.data?.status
)

process.exitCode = charge.json.success && simulate.json.success && inquiryJson.success ? 0 : 1
