# M7 evidence: Workshop (`0.7.0`)

Date: 2026-12-02. Stop 1 commit: `acb1800`; Stop 2 uncommitted changes listed in each log header.

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-8: workshop queue (inspection, payment, washing, collection), oldest first | PASS | `node scripts/evidence_run.ts M7 workshop-tests -- node ace test --files="tests/unit/order_messages.spec.ts" --files="tests/functional/workshop.spec.ts" --files="tests/browser/workshop_flow.spec.ts"` | see below |
| STAFF-9, SVC-3: inspection (`picked_up → in_inspection → awaiting_payment`), declared comparison, 1–60 items, 1 main + 0–10 add-ons, raised `"mulai dari"` logged, immutable `bills`/`bill_lines`, re-inspection replaces bill in place | PASS | `node scripts/evidence_run.ts M7 workshop-tests -- ...` | see below |
| MSG-1.3, D118: `"bill"` message via Fonnte when `WHATSAPP_ENABLED=true`, prefilled `wa.me` buttons on `/staf/proses/:id/periksa` and `/staf/proses` when `false` | PASS | `node scripts/evidence_run.ts M7 workshop-tests -- ...` | see below |
| STAFF-10: washing (`/staf/proses/:id/cuci`) with required proof photo (`PhotoKind.WASHING`), marks inspected items washed, routes by `return_method` | PASS | `node scripts/evidence_run.ts M7 workshop-tests -- ...` | see below |
| STAFF-11: shop collection handover (`ready_for_collection → completed`), `/staf/cetak/:id/label`, `/staf/cetak/:id/struk` (pre-M8 bill view) | PASS | `node scripts/evidence_run.ts M7 workshop-tests -- ...` | see below |
| General: full `npm run check` (lint, typecheck, all tests) + `npm run knip` | PASS | `node scripts/evidence_run.ts M7 check-knip-3 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for `STAFF-8`, `STAFF-9`, `SVC-3`, `MSG-1.3`, `STAFF-10`, `STAFF-11` (`tmp/evidence/M7/logs/workshop-tests.log`):

```text
unit / Order messages (MSG-1.1, MSG-1.2, MSG-1.3) (tests/unit/order_messages.spec.ts)
  ✔ "order received" names the order, pickup day and slot, and order link (8.93ms)
  ✔ "courier on the way" names the order and order link without staff name (MSG-1.2) (0.25ms)
  ✔ whatsappMessageUrl normalizes phone and encodes text (0.2ms)
  ✔ "bill ready" names the order, total, and order link (MSG-1.3) (3.44ms)

functional / Workshop queue & inspection (STAFF-8, STAFF-9, SVC-3, MSG-1.3) (tests/functional/workshop.spec.ts)
  ✔ guests and customers cannot access workshop routes (508.95ms)
  ✔ STAFF-8: workshop queue returns orders in workshop statuses oldest first (330.44ms)
  ✔ STAFF-9, SVC-3, MSG-1.3: start, inspect with raised mulai-dari price, replace bill on re-inspect, and keep declared items (361.66ms)
  ✔ STAFF-9 refuses lowering a mulai-dari service below its listed price (287.79ms)
  ✔ D118: when WHATSAPP_ENABLED=false, MSG-1.3 does not call Fonnte and exposes wa.me links (309.74ms)
  ✔ STAFF-10: washing requires proof photo, marks items washed, and routes by returnMethod (318.79ms)
  ✔ STAFF-11: handover completes ready_for_collection order; label and receipt enforce auth and status (400.74ms)

browser / Workshop browser flow (STAFF-8, STAFF-9, MSG-1.3) (tests/browser/workshop_flow.spec.ts)
  ✔ staff starts inspection, saves bill, sees wa.me button when WHATSAPP_ENABLED=false, and passes axe (6s)
  ✔ staff washes with proof photo, prints label & receipt, hands over in store, and passes axe (5s)

 PASSED 
Tests  13 passed (13)
exit 0
```

Excerpt for full check & knip (`tmp/evidence/M7/logs/check-knip-3.log`):

```text
> umimaclean@0.7.0 check
> node scripts/check.ts

ok   lint (38s)
ok   typecheck (13s)
ok   test (480s)

> umimaclean@0.7.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

## Run & view

1. Reset and seed the development database: `node ace migration:fresh --seed`.
2. Start the app (`npm run dev`), sign in at `/staf/masuk` with seeded staff (`+62 813 1234 5678` / `password123`).
3. Open **Proses** (`/staf/proses`):
   - **Periksa** tab: click **Mulai periksa** on a `picked_up` order, compare against **Deklarasi pelanggan**, edit items/services (or raise `"Mulai dari"` price), and click **Simpan & buat tagihan**.
   - **Bayar** tab: view billed orders, click **Periksa ulang** to replace the bill in place, or **Kirim tagihan WA** when `WHATSAPP_ENABLED=false`.
   - **Cuci** tab: click **Cuci** (`/staf/proses/:id/cuci`), attach a washing proof photo, and click **Selesai cuci**; or open **Label** / **Struk**.
   - **Ambil** tab: click **Label** (`/staf/cetak/:id/label`), **Struk** (`/staf/cetak/:id/struk`), or **Serahkan** to complete a `ready_for_collection` order.

## Screens

Stop 1 (backfilled from `tmp/evidence/M7-stop1/screenshots/`):

- `/staf/proses` at 360 px: mobile bottom nav with `Proses` active, 4 queue tabs, `UMC-00007` card with `Mulai periksa` button (`tmp/evidence/M7-stop1/screenshots/proses-antrean-360.png`)
- `/staf/proses` at 1440 px: staff sidebar with `Proses` active, 4 queue tabs, `UMC-00007` row with `Mulai periksa` button (`tmp/evidence/M7-stop1/screenshots/proses-antrean-1440.png`)
- `/staf/proses/:id/periksa` at 360 px: `Deklarasi pelanggan` card, editable item form with kind toggles, main/addon services, and sticky bottom total + submit (`tmp/evidence/M7-stop1/screenshots/proses-periksa-360.png`)
- `/staf/proses/:id/periksa` at 1440 px: desktop two-column item inputs and service grid with total `Rp60.000` and `Simpan & buat tagihan` (`tmp/evidence/M7-stop1/screenshots/proses-periksa-1440.png`)

Stop 2 (`tmp/evidence/M7-stop2/screenshots/`):

- `/staf/proses/:id/cuci` at 360 px: `Dalam Pencucian` + `Ambil di toko` + `Rp60.000` badges, item list, camera upload box, and `Selesai cuci` button (`tmp/evidence/M7-stop2/screenshots/proses-cuci-360.png`)
- `/staf/proses/:id/cuci` at 1440 px: desktop layout of washing item list and required proof photo upload card (`tmp/evidence/M7-stop2/screenshots/proses-cuci-1440.png`)
- `/staf/cetak/:id/label` at 360 px: 58 mm thermal label (`UMC-00012`, `AMBIL DI TOKO`, recipient, item count, `LUNAS`, store WA) with `Cetak` button (`tmp/evidence/M7-stop2/screenshots/cetak-label-360.png`)
- `/staf/cetak/:id/label` at 1440 px: centered 58 mm thermal label sheet with `Cetak` button (`tmp/evidence/M7-stop2/screenshots/cetak-label-1440.png`)
- `/staf/cetak/:id/struk` at 360 px: 58 mm thermal receipt (`STRUK PEMBAYARAN`, `UMC-00012`, itemized bill lines, total `Rp60.000`, pre-M8 payment note) (`tmp/evidence/M7-stop2/screenshots/cetak-struk-360.png`)
- `/staf/cetak/:id/struk` at 1440 px: centered 58 mm thermal receipt sheet with `Cetak` button (`tmp/evidence/M7-stop2/screenshots/cetak-struk-1440.png`)

## How it works

1. **Inspection & bill (`STAFF-9`, `SVC-3`, `MSG-1.3`, D119)**: `POST /staf/proses/:id/periksa/mulai` → `middleware.staff()` → `WorkshopController.startInspection` → `WorkshopService.startInspection` → `OrderService.transitionOrder(picked_up → in_inspection)`. Submitting `/staf/proses/:id/periksa` validates `saveInspectionValidator` → `WorkshopService.saveInspection` locks the order, verifies active services & `"mulai dari"` minimum prices, replaces only `order_items` where `phase = 'inspected'` (keeping `'declared'` untouched), sets `replaced_at` on any active `bills` row, inserts new `bills` + `bill_lines`, transitions `in_inspection → awaiting_payment` (or keeps `awaiting_payment` with an `OrderEvent` on re-inspection), logs `activity_logs` (including raised prices), and after commit sends `billReadyText` (`MSG-1.3`) for online orders or exposes `whatsappMessageUrl` when `WHATSAPP_ENABLED=false`.
2. **Washing (`STAFF-10`)**: `POST /staf/proses/:id/cuci` → `middleware.staff()` → `WorkshopController.finishWashing` validates `request.file('photo')` (≤ 8 MB, JPG/PNG/WebP) → `WorkshopService.finishWashing` locks the order, stores `PhotoKind.WASHING` via `ProofPhotoService` (cleaning up disk file on rollback), updates `washed_at` on `inspected` items, and transitions `in_cleaning` to `ready_for_collection` (`return_method = 'store'`) or `ready_for_delivery` (`return_method = 'delivery'`).
3. **Handover & print (`STAFF-11`)**: `POST /staf/proses/:id/serahkan` → `WorkshopService.handOverOrder` transitions `ready_for_collection → completed`. `GET /staf/cetak/:id/label` and `GET /staf/cetak/:id/struk` render `PrintLayout` sheets; receipt is restricted to `in_cleaning`, `ready_for_delivery`, `ready_for_collection`, and `completed`.

## Code tour

- `app/enums/{order_item_phase_enum,order_source_enum,return_method_enum}.ts`: item phase, order source, and return method enums.
- `database/migrations/179560000000{0,2,5,6}_*.ts` & `database/schema.ts`: `orders.source`/`return_method`, `order_items.phase`/`name`/`condition_note`/`washed_at`, `bills` (partial unique active bill), `bill_lines`.
- `app/models/{bill,bill_line,order,order_item}.ts`: `Bill` & `BillLine` models and `Order`/`OrderItem` relations.
- `app/helpers/order_messages.ts` & `app/services/whatsapp_service.ts`: `billReadyText` (`MSG-1.3`) and `'bill'` message kind.
- `app/validators/workshop_validator.ts`, `app/services/workshop_service.ts`, `app/controllers/workshop_controller.ts`, `start/routes.ts`: workshop queue, inspection, washing, handover, and thermal print flows.
- `inertia/pages/staff/process/{queue,inspection,washing}.tsx` & `inertia/pages/staff/print/{label,receipt}.tsx`: staff workshop & thermal print UI.
- `database/seeders/order_seeder.ts`: workshop `return_method`, `inspected` items, and active `bills`/`bill_lines`.
- `tests/{unit/order_messages,functional/workshop,browser/workshop_flow}.spec.ts`: unit, functional, and Playwright + axe coverage.

## Decisions & deviations

- **D119** (`docs/ARCHITECTURE.md` §7): Re-inspection before payment edits `/staf/proses/:id/periksa` while `status` remains `awaiting_payment`, replacing the active `bills` row in place without adding `awaiting_payment → in_inspection` to `ORD-3`.

## Known limitations / deferred

- `PaymentService.cancelLiveQrisPayments` on re-inspection (`PAY-4`) and `receipt.payment` details (`method`, `paidAt`, `cashReceived`, `change`, `transactionId`) on `/staf/cetak/:id/struk` are deferred to **M8 (Payments)**.
