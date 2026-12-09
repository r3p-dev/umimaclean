# M9 evidence: Walk-in orders (Stop 1 & Stop 2)

Date: 2026-12-02. Commit: `07bafc1` (+ uncommitted Stop 2 changes listed in each log header).

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| GUEST-7, GUEST-13, CUST-13, GUEST-4 (Stop 1: schema, `placeWalkInOrder`, unlock fallback, account linking) | PASS | `node scripts/evidence_run.ts M9-stop2 walkin-stop1-unit -- sh -c 'node ace test unit --files=order_service.spec.ts,account_service.spec.ts'` | see below |
| STAFF-12, STAFF-13, STAFF-15 (Stop 2: `/staf/transaksi` form, phone lookup, `localStorage` draft, intake photos, inspection redirect) | PASS | `EVIDENCE_MILESTONE=M9-stop2 node scripts/evidence_run.ts M9-stop2 walkin-stop2-pass -- sh -c 'node ace test functional --files=walk_in_orders.spec.ts && node ace test browser --files=walk_in_flow.spec.ts'` | see below |
| STAFF-14, GUEST-8, GUEST-9 (Stop 3: counter payment `/staf/transaksi/:id/bayar`, walk-in `MSG-1.1`) | NOT RUN (Stop 3) | Deferred to M9 Stop 3 | – |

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

- Counter payment page (`/staf/transaksi/:id/bayar`), walk-in `MSG-1.1` after payment, and `/staf/proses` "Bayar" tab link for walk-in rows are deferred to **M9 Stop 3**.
