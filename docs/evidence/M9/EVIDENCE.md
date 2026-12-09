# M9 evidence: Walk-in orders (Stop 1 & Stop 2)

Date: 2026-12-02. Commit: `07bafc1` (+ uncommitted Stop 2 changes listed in each log header).

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| GUEST-7, GUEST-13, CUST-13, GUEST-4 (Stop 1: schema, `placeWalkInOrder`, unlock fallback, account linking) | PASS | `node scripts/evidence_run.ts M9-stop2 walkin-stop1-unit -- sh -c 'node ace test unit --files=order_service.spec.ts,account_service.spec.ts'` | see below |
| STAFF-12, STAFF-13, STAFF-15 (Stop 2: `/staf/transaksi` form, phone lookup, `localStorage` draft, intake photos, inspection redirect) | PASS | `EVIDENCE_MILESTONE=M9-stop2 node scripts/evidence_run.ts M9-stop2 walkin-stop2-pass -- sh -c 'node ace test functional --files=walk_in_orders.spec.ts && node ace test browser --files=walk_in_flow.spec.ts'` | see below |
| STAFF-14, GUEST-8, GUEST-9, PAY-1, PAY-4, PAY-5, MSG-1.1 (Stop 3b: `/staf/transaksi/:id/bayar` cash + QRIS, walk-in `MSG-1.1`, `/staf/proses` Bayar tab link) | PASS | `EVIDENCE_MILESTONE=M9-stop3b node scripts/evidence_run.ts M9-stop3b walkin-stop3b-pass -- sh -c 'node ace test functional --files=walk_in_payments.spec.ts && node ace test browser --files=walk_in_flow.spec.ts'` | see Stop 3b below |

Excerpt for Stop 1 (`tmp/evidence/M9-stop2/logs/walkin-stop1-unit.log`):

```text
❯ Executed 1 seeders
  ✔ unlocks with matching 4 digits and gives identical error for wrong digits or missing order (262.64ms)
❯ Executed 1 seeders
  ✔ rate limits 5 wrong tries per 15 minutes per IP and per order (GUEST-5) (256.1ms)

unit / OrderService walk-in orders (STAFF-12, STAFF-13, GUEST-7, GUEST-4) (tests/unit/order_service.spec.ts)
❯ Executed 1 seeders
  ✔ creates unlinked walk-in at in_inspection with typed delivery address, intake photos, and no message (268.53ms)
❯ Executed 1 seeders
  ✔ links walk-in to existing customer account and lookupWalkInCustomerByPhone returns primary address (GUEST-7) (251.53ms)
❯ Reverted 19 migrations (98 ms)

 PASSED 

Tests  29 passed (29)
 Time  4s

exit 0
```

Excerpt for Stop 2 (`tmp/evidence/M9-stop2/logs/walkin-stop2-pass.log`):

```text
[ info ] loading hooks...
[ info ] generating indexes...
[ info ] codegen: created 7 file(s)
[ info ] booting application to run tests...
❯ Executed 19 migrations (371 ms)

browser / Walk-in browser flow (STAFF-12, STAFF-13, STAFF-15) (tests/browser/walk_in_flow.spec.ts)
❯ Executed 1 seeders
5:11:05 PM [vite] (ssr) connected.
  ✔ staff fills walk-in form, draft survives reload (STAFF-15), submits to inspection, and passes axe (6s)
❯ Reverted 19 migrations (107 ms)

 PASSED 

Tests  1 passed (1)
 Time  7s

exit 0
```

## Run & view

1. Start PostgreSQL and run `node ace migration:fresh --seed` inside `umimaclean/`.
2. Start dev server (`npm run dev`), sign in as Staff (`+62 813 1234 5678` / `password123`) at `/staf/masuk`.
3. Click **Walk-in** in the staff navigation (`/staf/transaksi`):
   - Enter a customer phone (`082111223344`) and click **Cari pelanggan** to auto-fill name and primary address, or type a guest name for an unlinked walk-in.
   - Set item counts (Sepatu, Tas, Helm), choose return method (`Ambil di toko` or `Antar ke alamat` with pin/area check), add 1–3 intake photos and optional note.
   - Reloading `/staf/transaksi` preserves text/number/pin fields (`localStorage`); submitting redirects to `/staf/proses/:id/periksa` and clears the draft.

## Screens

- `/staf/transaksi` at 360 px: mobile walk-in intake form with phone lookup, item steppers, return method toggle, photo picker, note, submit button, and bottom staff navigation (`tmp/evidence/M9-stop2/screenshots/walk-in-form-360.png`)
- `/staf/transaksi` at 1440 px: desktop walk-in intake form with active **Walk-in** sidebar item (`tmp/evidence/M9-stop2/screenshots/walk-in-form-1440.png`)

## How it works

1. **Phone lookup (`STAFF-12`, `GUEST-7`):** `GET /staf/transaksi/cari-pelanggan?phone=…` → `middleware.staff` → `WalkInOrdersController.lookupCustomer` (`lookupWalkInCustomerValidator`) → `OrderService.lookupWalkInCustomerByPhone` → returns `{ found, name, phone, primaryAddress }`.
2. **Create walk-in (`STAFF-12`, `STAFF-13`):** `POST /staf/transaksi` (multipart `FormData`) → `middleware.staff` → `WalkInOrdersController.store` (`placeWalkInValidator` + `request.files('photos')`) → `OrderService.placeWalkInOrder` → creates `orders` (`in_inspection`, `walk_in`), optional `order_addresses`, `N` declared `order_items`, 1–3 `intake` `order_photos`, `order_events`, and `activity_logs` → redirects to `/staf/proses/:id/periksa` without sending WhatsApp.
3. **Inspection save redirect (`STAFF-14` prep):** `POST /staf/proses/:id/periksa` → `WorkshopController.saveInspection` redirects `walk_in` orders to `/staf/transaksi/:id/bayar` (UI in Stop 3).
4. **Account linking (`GUEST-13`, `CUST-13`):** `AccountService.createCustomer` and `AccountService.changePhone` update `orders` where `user_id IS NULL AND source = 'walk_in' AND guest_phone = phone`.

## Code tour

- `database/migrations/1795600000000_create_orders_table.ts`: nullable `user_id`/`pickup_*`, `guest_name`, `guest_phone`, `last_payment_reminded_at`, `orders_walk_in_request_key_unique`.
- `app/models/order.ts`: nullable `pickupStartsAt`/`pickupEndsAt` clock accessors, `customerPhone()`, `customerName()`.
- `app/services/order_service.ts`: `lookupWalkInCustomerByPhone`, `placeWalkInOrder`, `verifyUnlockDigits` fallback.
- `app/services/account_service.ts`: walk-in linking in `createCustomer` and `changePhone`.
- `app/validators/walk_in_validator.ts`: `lookupWalkInCustomerValidator` and `placeWalkInValidator`.
- `app/controllers/walk_in_orders_controller.ts`: `create`, `lookupCustomer`, `store`.
- `app/controllers/workshop_controller.ts`: redirects walk-in orders to `/staf/transaksi/:id/bayar` after saving inspection.
- `inertia/lib/navigation/staff_links.ts` & `inertia/components/organisms/staff_navigation.tsx`: **Walk-in** nav item.
- `inertia/pages/staff/walk_in.tsx`: `/staf/transaksi` form with `localStorage` draft (`STAFF-15`) and `PinPicker`.
- `tests/functional/walk_in_orders.spec.ts` & `tests/browser/walk_in_flow.spec.ts`: functional + Playwright/axe coverage.

## Decisions & deviations

- `D123`: Walk-in schema (`orders.user_id` & `pickup_*` nullable, `guest_name`/`guest_phone`), `N` declared `order_items` with default `type` (`"Sepatu"`/`"Tas"`/`"Helm"`), `"Alamat antar"` label for unlinked delivery, and `D118` exception for walk-in `MSG-1.1`.

## Known limitations / deferred

- Counter payment page (`/staf/transaksi/:id/bayar`), walk-in `MSG-1.1` after payment, and `/staf/proses` "Bayar" tab link for walk-in rows are deferred to **M9 Stop 3b**.

---

## Stop 3a: Passwordless walk-in customer accounts (`D124`, 2026-12-10)

Supersedes `D123 (1)–(2)` by owner decision: every order belongs to a `users` row (`orders.user_id` is `NOT NULL` again; `guest_name`, `guest_phone`, and `orders_walk_in_request_key_unique` are removed; `users.password` is nullable).

### Checklist (Stop 3a)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| GUEST-7, GUEST-10, GUEST-12, GUEST-13, STAFF-12, CUST-13, ACC-3, D118, D124 (Stop 3a: passwordless walk-in accounts, registration completion, phone-change merge, sign-in/reset refusals, full suite & knip) | PASS | `node scripts/evidence_run.ts M9-stop3a check-and-knip-2 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt (`tmp/evidence/M9-stop3a/logs/check-and-knip-2.log`):

```text
> umimaclean@0.8.0 check
> node scripts/check.ts

ok   lint (40s)
ok   typecheck (14s)
ok   test (515s)

> umimaclean@0.8.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### How it works (Stop 3a)

1. **Walk-in intake (`STAFF-12`, `GUEST-7`):** `POST /staf/transaksi` → `WalkInOrdersController.store` → `OrderService.placeWalkInOrder` calls `AccountService.getOrCreateWalkInCustomer({ name, phone }, trx)` in the order transaction to reuse an existing customer or create a passwordless customer (`password = null`). Typed delivery addresses stay only on `order_addresses`. `Order.customerPhone()` and `Order.customerName()` read only from `this.user`.
2. **Registration (`GUEST-10`, `GUEST-13`):** `User.isPhoneTaken` filters `whereNotNull('password')`, so both `RegistrationController.store` (`WHATSAPP_ENABLED=false`) and `OtpService.startRegistration` (`WHATSAPP_ENABLED=true`) allow registering with a walk-in phone. `AccountService.createCustomer` updates the existing passwordless row (form name, password hash, same `id`) instead of creating a duplicate user; `#linkWalkInOrders` is removed.
3. **Sign-in, forgot password, owner reset (`ACC-3`, `GUEST-12`, `D118`):** `AccountService.#checkSignInPassword` refuses `!existing.isRegistered()` with `SIGN_IN_FAILED_MESSAGE` and counts toward the phone/IP throttle. `OtpService.startPasswordReset` treats passwordless accounts as unregistered (`shouldDeliver: false`). `AccountService.adminResetCustomerPassword` refuses passwordless accounts with an Indonesian hint to register.
4. **Phone change (`CUST-13`):** `AccountService.changePhone` refuses another registered account's phone, and when changing to a passwordless account's phone, moves its `orders` and `customer_addresses` (demoting `is_primary` if the target user already has one) and deletes the passwordless account in one transaction.

### Code tour (Stop 3a)

- `docs/PRD/{guest,staff,customer,shared,summary}.md` & `docs/PLAN.md`: updated PRD rules and M9 acceptance criterion for passwordless walk-in accounts.
- `database/migrations/1761885935168_create_users_table.ts`, `database/migrations/1795600000000_create_orders_table.ts`, `database/schema.ts`: nullable `users.password`, `orders.user_id` `NOT NULL`, removed `guest_name`/`guest_phone`/`orders_walk_in_request_key_unique`, regenerated `schema.ts`.
- `app/models/user.ts` & `app/models/order.ts`: `User.isRegistered()`, `User.isPhoneTaken` (`whereNotNull('password')`), removed guest fallbacks on `Order`.
- `app/services/account_service.ts` & `app/services/otp_service.ts`: `getOrCreateWalkInCustomer`, `createCustomer` completion, `changePhone` merge/delete, passwordless sign-in & owner-reset refusals, `RESET_PASSWORD` guard.
- `app/services/order_service.ts`: `placeWalkInOrder` gets-or-creates passwordless customer via `AccountService`.
- `database/seeders/{user_seeder,order_seeder}.ts`: seeded one passwordless walk-in customer (`+62 812 3456 7890`, shown as `(belum daftar)`) and one walk-in order.
- `tests/unit/{account_service,order_service}.spec.ts`, `tests/functional/{registration,password_reset,thesis_toggles,walk_in_orders}.spec.ts`, `tests/browser/walk_in_flow.spec.ts`: updated & new tests by requirement ID.
- `docs/ARCHITECTURE.md`: added `D124` (superseding `D123 (1)–(2)`).

---

## Stop 3b: Walk-in counter payment, `MSG-1.1` walk-in, and release `0.9.0` (`D125`, 2026-12-10)

### Checklist & excerpt (Stop 3b)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-14, GUEST-8, GUEST-9, PAY-1, PAY-4, PAY-5, MSG-1.1 | PASS | `EVIDENCE_MILESTONE=M9-stop3b node scripts/evidence_run.ts M9-stop3b walkin-stop3b-pass -- sh -c 'node ace test functional --files=walk_in_payments.spec.ts && node ace test browser --files=walk_in_flow.spec.ts'` | see below |
| Full M9 check (`npm run check && npm run knip`) | PASS | `node scripts/evidence_run.ts M9-stop3b check-and-knip-2 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt (`tmp/evidence/M9-stop3b/logs/check-and-knip-2.log`):

```text
> umimaclean@0.9.0 check
> node scripts/check.ts

ok   lint (40s)
ok   typecheck (14s)
ok   test (510s)

> umimaclean@0.9.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

Excerpt (`tmp/evidence/M9-stop3b/logs/walkin-stop3b-pass.log`):

```text
browser / Walk-in browser flow (STAFF-12, STAFF-13, STAFF-15) (tests/browser/walk_in_flow.spec.ts)
❯ Executed 1 seeders
4:52:41 AM [vite] (ssr) connected.
  ✔ staff fills walk-in form, draft survives reload (STAFF-15), submits to inspection, and passes axe (8s)
❯ Executed 1 seeders
  ✔ staff shows QRIS on walk-in bayar page and passes axe (STAFF-14, PAY-1) (3s)
❯ Reverted 19 migrations (108 ms)

 PASSED 

Tests  2 passed (2)
 Time  10s

exit 0
```

### Screens (Stop 3b)

- `/staf/transaksi/:id/bayar` (cash) at 360 px: itemized bill, cash received input with live change (`Rp0`), "Terima Tunai" button, and QRIS unavailable notice when unconfigured (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-cash-360.png`)
- `/staf/transaksi/:id/bayar` (cash) at 1440 px: desktop counter payment view inside `StaffLayout` with active **Walk-in** sidebar item (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-cash-1440.png`)
- `/staf/transaksi/:id/bayar` (QRIS shown) at 360 px: dynamic QRIS image and `14:59` countdown below the cash card (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-qris-360.png`)
- `/staf/transaksi/:id/bayar` (QRIS shown) at 1440 px: desktop counter payment view displaying the scanned QRIS card and countdown (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-qris-1440.png`)
- `/staf/transaksi/:id/bayar` (paid) at 360 px: "Pembayaran Lunas" summary showing method (`Tunai`), total (`Rp95.000`), cash received (`Rp100.000`), change (`Rp5.000`), and **Cetak struk** / **Walk-in baru** actions (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-paid-360.png`)
- `/staf/transaksi/:id/bayar` (paid) at 1440 px: desktop paid confirmation card with receipt and new walk-in buttons (`tmp/evidence/M9-stop3b/screenshots/walk-in-pay-paid-1440.png`)

### How it works (Stop 3b)

1. **Counter payment page (`STAFF-14`, `PAY-5`):** `GET /staf/transaksi/:id/bayar` → `middleware.staff` → `CounterPaymentsController.show` → `PaymentService.getPayPageContext` → redirects online orders to `/staf/proses`, or renders `staff/walk_in_pay` with `cashAvailable`, `qrisAvailable`, `qrisEnabledByStore`, and `qrisConfigured`.
2. **Cash & QRIS actions (`PAY-1`, `PAY-4`):** `POST /staf/transaksi/:id/bayar/tunai` → `CounterPaymentsController.storeWalkInCash` → `PaymentService.recordCashPayment` (cancels live QRIS, transitions to `in_cleaning`, sends `MSG-1.1` walk-in after commit); `POST /staf/transaksi/:id/bayar/qris` → `CounterPaymentsController.createQris` → `PaymentService.startQrisPayment` → `QrisPaymentPanel` subscribes to Transmit `orders/:id/payment` for live updates (`D122`).
3. **Walk-in `MSG-1.1` (`GUEST-9`, `MSG-3`):** `PaymentService.#sendWalkInOrderReceived` sends `walkInReceivedText` (`kind: 'order_received'`) after commit in `recordCashPayment` and the `paid` branch of `applyQrisStatus` only for `walk_in` orders whose payment newly became `paid`.
4. **Workshop Bayar tab:** `inertia/pages/staff/process/queue.tsx` links `walk_in` rows in the **Bayar** tab to `/staf/transaksi/:id/bayar`.

### Code tour (Stop 3b)

- `docs/PRD/shared.md` & `docs/ARCHITECTURE.md`: aligned `PAY-2` and Belibayar tables with `D122` (no "Cek status" button) and recorded `D125`.
- `app/helpers/order_messages.ts` & `app/services/payment_service.ts`: added `walkInReceivedText`, `cashAvailable` in `getPayPageContext`, and `#sendWalkInOrderReceived` after commit.
- `start/routes.ts`, `app/controllers/counter_payments_controller.ts`, `app/controllers/workshop_controller.ts`: added `staff.walkin.pay`, `staff.walkin.pay.cash`, `staff.walkin.pay.qris`, and `toRoute` redirect from `saveInspection`.
- `inertia/components/molecules/qris_payment_panel.tsx`, `inertia/pages/customer/orders/pay.tsx`, `inertia/pages/staff/walk_in_pay.tsx`, `inertia/pages/staff/process/queue.tsx`: shared QRIS/Transmit panel, walk-in payment page, and Bayar tab link.
- `database/seeders/order_seeder.ts`: added seeded walk-in order in `awaiting_payment`.
- `tests/functional/walk_in_payments.spec.ts` & `tests/browser/walk_in_flow.spec.ts`: full functional & browser coverage + screenshots.
- `package.json`, `package-lock.json`, `CHANGELOG.md`, `docs/PLAN.md`: `0.9.0` release bump.
