# M8 (Stop 1 & Stop 2) evidence: Payments (Belibayar QRIS, webhooks, cash, receipts)

Date: 2026-12-02.

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| `PAY-3`, `PAY-7`, `D120`: payment state machine, `PaymentService` & Belibayar signing | PASS | `node scripts/evidence_run.ts M8-stop2 state-machine-and-service -- node ace test unit --files payment_status.spec.ts,payment_service.spec.ts` | see below |
| `PAY-1`, `PAY-2`, `PAY-4`, `PAY-5`, `CUST-10`, `CUST-11`, `STAFF-14`: functional routes, webhook, cash, receipts | PASS | `node scripts/evidence_run.ts M8-stop2 payments-functional -- node ace test functional --files payments.spec.ts` | see below |
| `CUST-10`, `CUST-11`, `STAFF-14`: browser flows, QR rendering, Axe a11y, 360/1440 px | PASS | `node scripts/evidence_run.ts M8-stop2 payments-browser -- node ace test browser --files payments_flow.spec.ts` | see below |
| Full suite, lint, typecheck, dead-code audit | PASS | `npm run check && npm run knip` | `ok lint`, `ok typecheck`, `ok test`, `Knip found no issues` |
| `PAY-6`: `node ace payments:remind` (24h, +2d, 10:00–15:00 WIB, mismatch skip, failed-send retry) | PASS | `node scripts/evidence_run.ts M8 payments-remind -- node ace test unit --files payments_remind.spec.ts` | see below |
| Belibayar Sandbox 1x live verification (charge, simulate success, webhook -> 200 -> paid) | webhook PASS | `node scripts/evidence_run.ts M8 belibayar-sandbox-webhook -- node --import=@poppinss/ts-exec tmp/verify_belibayar_sandbox.ts` | see below |

Excerpt for `state-machine-and-service` (`tmp/evidence/M8-stop2/logs/state-machine-and-service.log`):

```text
  ✔ startQrisPayment reuses live QR, rate limits at 5 per 15 minutes, and respects PAY-5 (88.69ms)
  ✔ applyBelibayarStatus handles paid, amount_mismatch, refund_due, and idempotency (43.48ms)
  ✔ recordCashPayment works without Belibayar and cancels live QRIS (PAY-4) (33.89ms)

unit / Payment status machine (PAY-3, PAY-7) (tests/unit/payment_status.spec.ts)
  ✔ every payment status and method has an Indonesian label (1ms)
  ✔ canTransitionTo matches PAYMENT_TRANSITIONS for every status pair (1.51ms)
❯ Reverted 19 migrations (88 ms)

 PASSED 

Tests  7 passed (7)
 Time  301ms
```

Excerpt for `payments-functional` (`tmp/evidence/M8-stop2/logs/payments-functional.log`):

```text
functional / Payments functional routes (PAY-1..PAY-7, CUST-10, CUST-11) (tests/functional/payments.spec.ts)
{"level":40,"time":1796188876474,"pid":5635,"hostname":"fedora","name":"umimaclean","request_id":"c07c8b24-1e8c-43e8-9802-eea0c00c0e39","x-request-id":"c07c8b24-1e8c-43e8-9802-eea0c00c0e39","msg":"Access denied"}
  ✔ CUST-10, PAY-1: customer creates QRIS charge and authorization blocks others (499.85ms)
{"level":40,"time":1796188876848,"pid":5635,"hostname":"fedora","name":"umimaclean","request_id":"d7a2bbeb-26ec-43dc-804f-3fe3b7509222","x-request-id":"d7a2bbeb-26ec-43dc-804f-3fe3b7509222","msg":"Signature webhook tidak valid."}
  ✔ PAY-2: webhook verifies X-Belibayar-Signature, confirms via inquiry, and is idempotent (102.82ms)
  ✔ STAFF-14, PAY-4: staff records cash payment, cancels live QRIS, and receipt shows payment (101.48ms)
  ✔ CUST-11: customer receipt is only available for completed orders (59.45ms)
❯ Reverted 19 migrations (101 ms)

 PASSED 

Tests  4 passed (4)
 Time  904ms
```

Excerpt for `payments-browser` (`tmp/evidence/M8-stop2/logs/payments-browser.log`):

```text
browser / Payments browser flows (CUST-10, CUST-11, STAFF-14) (tests/browser/payments_flow.spec.ts)
  ✔ customer pays via QRIS and views receipt on completed order (3s)
  ✔ staff records cash payment on /staf/proses Bayar tab (1s)
❯ Reverted 19 migrations (96 ms)

 PASSED 

Tests  2 passed (2)
 Time  4s
```

Excerpt for `payments-remind` (`tmp/evidence/M8/logs/payments-remind.log`):

```text
unit / Payment reminders PAY-6 (fixed clock) (tests/unit/payments_remind.spec.ts)
  ✔ nextPaymentReminderAt follows 24h, 2-day repeat, and 10:00–15:00 Jakarta window (11.67ms)
  ✔ sendDuePaymentReminders enforces window, online-only, mismatch skip, and failed-send retry (70.72ms)
❯ Reverted 20 migrations (101 ms)

 PASSED 

Tests  2 passed (2)
 Time  220ms
```

Excerpt for `belibayar-sandbox-webhook` (`tmp/evidence/M8/logs/belibayar-sandbox-webhook.log`):

```text
charge_ok: {"orderNumber":"UMC-00017","reference":"UMC-00017-Q1-d187f2","transactionId":"QR5TLIG8DPL9I0ROA1","status":"pending","hasQrContent":false,"expiresAt":"2026-12-02T15:07:13.000+07:00"}
simulate: 200 {"success":true,"messages":"Simulasi sandbox dijalankan"}
webhook_confirmed: {"waitSeconds":2,"paymentStatus":"paid","orderStatus":"in_cleaning","paidAt":"2026-12-02T14:52:14.540+07:00"}
```

## Run & view

- Migrate: `node ace migration:run`
- Configure `.env`: `BELIBAYAR_API_KEY`, `BELIBAYAR_SECRET`, `BELIBAYAR_SANDBOX=true` (optional; without keys QRIS shows as unavailable per `PAY-5` while counter cash works normally).
- Customer QRIS flow: sign in at `/masuk`, open an `awaiting_payment` order at `/pesanan/:id`, click **Bayar Sekarang** → `/pesanan/:id/bayar`, press **Bayar** to generate QRIS + countdown, or **Cek status** to inquire.
- Customer receipt: open a `completed` order at `/pesanan/:id`, click **Lihat Struk** → `/pesanan/:id/struk`.
- Staff counter cash: sign in at `/staf/masuk`, open `/staf/proses`, switch to the **Bayar** tab, click **Terima Tunai**, enter cash received, and submit.
- Payment reminders (`PAY-6`): `node ace payments:remind` (sends only during `10:00–15:00` Asia/Jakarta).
- Belibayar Sandbox 1x verification (once `BELIBAYAR_API_KEY=byr_test_...`, `BELIBAYAR_SECRET=...`, `BELIBAYAR_SANDBOX=true` are set in `.env` and machine IP is whitelisted):
  ```fish
  node --input-type=module -e "import 'dotenv/config'; import crypto from 'node:crypto'; const key=process.env.BELIBAYAR_API_KEY, sec=process.env.BELIBAYAR_SECRET, ref='UMC-SBX-'+Date.now(); const sign=(b)=>crypto.createHmac('sha256',sec).update(b).digest('hex'); const cBody=JSON.stringify({reference:ref,amount:15000,pay_method:{method:'qris'},static_qr:false,customer_name:'Sandbox Test',customer_email:'6281200000000@pelanggan.umimaclean.id',expired_time:Math.floor(Date.now()/1000)+900}); const c=await fetch('https://api.belibayar.id/direct/v1/sandbox/payment/charge',{method:'POST',headers:{'X-Api-Key':key,'X-Signature':sign(cBody),'Content-Type':'application/json'},body:cBody}).then(r=>r.json()); console.log('charge:', c); const sBody=JSON.stringify({reference:ref,action:'success'}); const s=await fetch('https://api.belibayar.id/direct/v1/sandbox/payment/simulate',{method:'POST',headers:{'X-Api-Key':key,'X-Signature':sign(sBody),'Content-Type':'application/json'},body:sBody}).then(r=>r.json()); console.log('simulate:', s); const ts=Math.floor(Date.now()/1000).toString(); const q=await fetch('https://api.belibayar.id/direct/v1/sandbox/payment/status/'+ref,{headers:{'X-Api-Key':key,'X-Timestamp':ts,'X-Signature':sign(':'+ts)}}).then(r=>r.json()); console.log('inquiry:', q);"
  ```

## Screens

- `/pesanan/:id/bayar` at 360 px: itemized bill, self-rendered QRIS image, `15:00` countdown, "Cek status" button, and WhatsApp link (`tmp/evidence/M8-stop2/screenshots/bayar-qris-360.png`)
- `/pesanan/:id/bayar` at 1440 px: desktop layout with itemized bill card, centered QRIS card, `14:58` countdown, and "Cek status" button (`tmp/evidence/M8-stop2/screenshots/bayar-qris-1440.png`)
- `/pesanan/:id/struk` at 360 px: receipt card with store header, itemized lines, total, cash payment details (`Tunai`, `Uang diterima`, `Kembalian`), and "Cetak struk" button (`tmp/evidence/M8-stop2/screenshots/struk-360.png`)
- `/pesanan/:id/struk` at 1440 px: centered receipt card on desktop with full itemization and payment summary (`tmp/evidence/M8-stop2/screenshots/struk-1440.png`)
- `/staf/proses` (Bayar tab, cash modal) at 360 px: "Terima Tunai" modal dialog with bill total, numeric input, live change calculation, and action buttons (`tmp/evidence/M8-stop2/screenshots/staf-terima-tunai-360.png`)
- `/staf/proses` (Bayar tab, cash modal) at 1440 px: desktop workshop queue behind the "Terima Tunai" modal dialog (`tmp/evidence/M8-stop2/screenshots/staf-terima-tunai-1440.png`)

## How it works

1. **QRIS Charge (`PAY-1`, `CUST-10`)**: `GET /pesanan/:id/bayar` → `PaymentsController.show` (authorizes owner customer, staff, or unlocked guest session) → `PaymentService.getPayPageContext` → `customer/orders/pay.tsx`. Pressing **Bayar** posts to `POST /pesanan/:id/bayar` → `PaymentService.startQrisPayment` (reuses live `pending` QRIS if unexpired, enforces max 5 charges per 15 minutes, calls `POST /direct/v1[/sandbox]/payment/charge` with raw-body `X-Signature`, inserts `payments` row).
2. **Belibayar Webhook (`PAY-2`)**: `POST /webhooks/belibayar` (CSRF-exempt in `config/shield.ts`) → `BelibayarWebhooksController.handle` → `PaymentService.handleWebhook` (verifies `X-Belibayar-Signature` HMAC-SHA256 on raw body in constant time, ignores `withdrawal.*` events with 200, confirms status via `GET /direct/v1[/sandbox]/payment/status/:reference` with legacy v1 `X-Timestamp`, locks `Payment` & `Order` `FOR UPDATE`, verifies amount == active bill total, updates payment & transitions order `awaiting_payment → in_cleaning` idempotently).
3. **Counter Cash & Re-inspection Cancel (`STAFF-14`, `PAY-4`)**: `POST /staf/proses/:id/tunai` → `CounterPaymentsController.store` → `PaymentService.recordCashPayment` (creates `paid` `cash` payment, transitions order `awaiting_payment → in_cleaning`, then cancels any live QRIS after commit). `WorkshopService.saveInspection` also calls `PaymentService.cancelLiveQrisPayments` after commit when re-inspecting an `awaiting_payment` order.

## Code tour

- `docs/PRD/{shared,owner,summary}.md`, `docs/ARCHITECTURE.md`, `docs/CONVENTIONS.md`, `docs/PLAN.md`, `AGENTS.md`, `inertia/pages/legal/privacy.tsx`: Belibayar migration docs and `D120`.
- `app/services/{turnstile_service,osrm_service}.ts`, `tests/helpers/fake_turnstile_service.ts`, `tests/unit/turnstile_service.spec.ts`: renamed from `*Gateway` for service-naming consistency.
- `start/env.ts`, `.env.example`, `.env.test`: `BELIBAYAR_API_KEY`, `BELIBAYAR_SECRET`, `BELIBAYAR_SANDBOX`.
- `database/migrations/1795600000007_create_payments_table.ts`, `database/migrations/1795600000008_add_last_payment_reminded_at_to_orders_table.ts`, `database/schema.ts`, `app/models/payment.ts`, `app/enums/payment_{method,status}_enum.ts`: `payments` table with partial unique `paid` index, `PAYMENT_TRANSITIONS`, and `orders.last_payment_reminded_at`.
- `commands/payments_remind.ts`, `tests/unit/payments_remind.spec.ts`: `node ace payments:remind` (`PAY-6`) with fixed-clock tests.
- `app/services/payment_service.ts`, `app/services/setting_service.ts`, `app/services/workshop_service.ts`: Belibayar Direct API client, payment state machine, QRIS/cash/webhook flows, and re-inspection QRIS cancellation.
- `app/controllers/{belibayar_webhooks,payments,counter_payments,workshop}_controller.ts`, `app/validators/payment_validator.ts`, `config/shield.ts`, `start/routes.ts`: HTTP endpoints and receipt payment population.
- `inertia/pages/customer/orders/{pay,receipt,show}.tsx`, `inertia/pages/staff/process/queue.tsx`: QRIS pay page (`qrcode`), customer receipt, Bayar/Struk CTAs, and staff "Terima Tunai" dialog.
- `tests/unit/payment_{status,service}.spec.ts`, `tests/functional/payments.spec.ts`, `tests/browser/payments_flow.spec.ts`: unit, functional, and browser tests.

## Decisions & deviations

- **`D120`**: Switched payment provider from Midtrans Core API to **Belibayar Direct API v1** (`PaymentService` directly over `fetch` + `node:crypto` matching `WhatsAppService`; deterministic placeholder email `<phone>@pelanggan.umimaclean.id`; legacy v1 `X-Timestamp` for inquiry, raw-body `X-Signature` for charge/cancel, `X-Belibayar-Signature` for webhooks). Sandbox charge responses return `data.qr_code` (SVG data URI) without `qr_content`, so `PaymentService.chargeQris` accepts `qr_content || qr_url || qr_code` and `pay.tsx` falls back to `qrUrl`.
- **`D121`**: Set `dns.setDefaultResultOrder('ipv4first')` and `net.setDefaultAutoSelectFamily(false)` in `start/kernel.ts` so outbound `fetch()` to `api.belibayar.id` connects over IPv4 without stalling on unreachable IPv6 (`ENETUNREACH` / `ETIMEDOUT`).
- **`D122`**: Added `BELIBAYAR_WEBHOOK_SECRET` for `X-Belibayar-Signature` verification (with rejection-reason logging), removed the manual `"Cek status"` button and `/pesanan/:id/bayar/cek` route, and configured AdonisJS Transmit (`orders/:id/payment` in `start/transmit.ts`) so `/pesanan/:id/bayar` receives live SSE updates without polling.
- Renamed `TurnstileGateway` to `TurnstileService` for naming consistency.
- Added `qrcode` (`+ @types/qrcode`) and `@adonisjs/transmit`, `@adonisjs/transmit-client` to `docs/DEPENDENCIES.md`.

## Known limitations / deferred

- **Sandbox webhook & tunnel**: Local dev exposes webhook-only ingress via Cloudflare Tunnel (`POST https://webhook.r3p.dev/webhooks/belibayar -> localhost:3333`). `PaymentService.startQrisPayment` omits `callback_url` on charge requests so Belibayar uses the merchant account's Callback URL configured in Kredensial. With `BELIBAYAR_WEBHOOK_SECRET` set, Belibayar Sandbox delivered the `paid` webhook within 2 seconds, verified cleanly (`200 OK`), confirmed via inquiry, and moved `UMC-00017` to `in_cleaning`.
