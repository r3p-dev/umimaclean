# M10a evidence: Owner area: orders, money, activity

Date: 2026-12-10.

## Stop 1 — Activity log, summary, MSG-2

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| OWN-1 (`/admin/aktivitas`, `ActivityCategory` cleanup, `orderId` recorded, customer actions excluded) | PASS | `node scripts/evidence_run.ts M10a stop1-tests-5 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_report_service.spec.ts,msg2_no_staff_messages.spec.ts,owner_summary_activity.spec.ts,owner_stop1_flow.spec.ts"'` | see below |
| OWN-2 (`/admin` real Asia/Jakarta metrics, 30-day active-bill services report, inactive customer count, latest staff activity) | PASS | `node scripts/evidence_run.ts M10a stop1-tests-5 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_report_service.spec.ts,msg2_no_staff_messages.spec.ts,owner_summary_activity.spec.ts,owner_stop1_flow.spec.ts"'` | see below |
| MSG-2 (no WhatsApp messages ever sent to staff or owner phones across all `MessageKind` triggers) | PASS | `node scripts/evidence_run.ts M10a stop1-tests-5 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_report_service.spec.ts,msg2_no_staff_messages.spec.ts,owner_summary_activity.spec.ts,owner_stop1_flow.spec.ts"'` | see below |

Excerpt for `OWN-1`, `OWN-2`, `MSG-2` (`tmp/evidence/M10a/logs/stop1-tests-5.log`):

```text
unit / MSG-2: no WhatsApp messages ever go to staff or owner (tests/unit/msg2_no_staff_messages.spec.ts)
❯ Executed 1 seeders
  ✔ all message kinds send only to customer phones, never to staff or owner phones (470.49ms)

unit / OwnerReportService (OWN-1, OWN-2) (tests/unit/owner_report_service.spec.ts)
  ✔ listActivityLogs excludes customer actions, filters by category, and paginates (OWN-1) (26.8ms)
  ✔ getSummary computes Asia/Jakarta today numbers, active-bill services report, and inactive customers including walk-ins (OWN-2) (50.1ms)

functional / Owner summary & activity log routes (OWN-1, OWN-2) (tests/functional/owner_summary_activity.spec.ts)
  ✔ guest, customer, and staff are refused on /admin and /admin/aktivitas (OWN-1, OWN-2) (123.46ms)
  ✔ owner gets summary metrics on /admin and filtered/paginated staff logs on /admin/aktivitas (OWN-1, OWN-2) (69.66ms)

browser / Owner Stop 1 Browser Flow (OWN-1, OWN-2) (tests/browser/owner_stop1_flow.spec.ts)
❯ Executed 1 seeders
5:40:08 AM [vite] (ssr) connected.
  ✔ owner views real summary on /admin and filters /admin/aktivitas with zero axe violations (6s)
❯ Reverted 19 migrations (92 ms)

 PASSED 

Tests  6 passed (6)
```

### Run & view (Stop 1)

1. From a clean checkout: `npm install && node ace migration:fresh --seed && npm run dev`.
2. Sign in at `/staf/masuk` as the seeded owner (`081200000001`).
3. `/admin` displays today's Asia/Jakarta metrics (`Omzet hari ini`, `Transaksi lunas`, `Pesanan masuk hari ini`, `Pelanggan tidak aktif (>60 hr)`), `Laporan Layanan (30 Hari Terakhir)`, `Aktivitas Staf Terbaru` with `Lihat semua`, and `Reset Kata Sandi Pelanggan`.
4. Click `Lihat semua` or `Aktivitas Staf` in the sidebar to open `/admin/aktivitas`; filter by category (`Semua`, `Autentikasi`, `Pesanan`, `Pembayaran`, `Layanan`, `Pengaturan`, `Area Layanan`, `Akun`, `Biaya Operasional`) and page through results.

### Screens (Stop 1)

- `/admin` at 360 px: mobile stacked layout showing the 4 metric cards, 30-day services report card, latest staff activity card, and customer password reset card (`tmp/evidence/M10a/screenshots/owner_dashboard_360.png`).
- `/admin` at 1440 px: owner sidebar with `Aktivitas Staf`, 4-column metric grid, 2-column services report & latest staff activity cards, and full-width customer password reset card (`tmp/evidence/M10a/screenshots/owner_dashboard_1440.png`).
- `/admin/aktivitas` at 360 px: mobile header, wrapping category filter buttons with `Autentikasi` active, and activity log entry card (`tmp/evidence/M10a/screenshots/owner_activity_360.png`).
- `/admin/aktivitas` at 1440 px: owner sidebar with `Aktivitas Staf` active, horizontal category filter bar, and activity log list (`tmp/evidence/M10a/screenshots/owner_activity_1440.png`).

### How it works (Stop 1)

- `/admin`: `GET /admin` → `middleware.admin()` → `OwnerSummaryController.index` → `OwnerReportService.getSummary` (queries `payments` & `orders` with Asia/Jakarta `timestamptz` day boundaries, `bill_lines` of active bills `replaced_at IS NULL` on `paid` orders over 30 days, inactive customers including passwordless walk-in accounts `D124` against `SettingService.getInactiveCustomerDays()`, and top 10 `ActivityLog` rows) → `inertia.render('admin/dashboard')`.
- `/admin/aktivitas`: `GET /admin/aktivitas` → `middleware.admin()` → `ActivityLogsController.index` → `OwnerReportService.listActivityLogs` (filters `user_id IS NULL` or `role IN STAFF_ROLES`, optional `category`, paginates 25/page) → `inertia.render('admin/activity')`.

### Code tour (Stop 1)

- `app/enums/activity_category_enum.ts`: unified `ActivityCategory` enum and `ActivityCategoryLabel` Indonesian map.
- `app/models/activity_log.ts`: added `user` and `order` `belongsTo` relations.
- `app/services/order_service.ts`, `app/services/trip_service.ts`, `app/services/workshop_service.ts`, `app/services/payment_service.ts`, `app/services/pickup_slot_service.ts`, `app/services/setting_service.ts`, `app/services/area_service.ts`, `app/services/price_list_service.ts`, `app/services/account_service.ts`: standardized `ActivityCategory` usage and recorded missing `orderId` in `OrderService.transitionOrder` and `TripService.markArrived`.
- `app/services/owner_report_service.ts`: `listActivityLogs` (`OWN-1`) and `getSummary` (`OWN-2`).
- `app/controllers/owner_summary_controller.ts`, `app/controllers/activity_logs_controller.ts`: Inertia controllers for `/admin` and `/admin/aktivitas`.
- `inertia/pages/admin/dashboard.tsx`, `inertia/pages/admin/activity.tsx`, `inertia/lib/navigation/owner_links.ts`: owner summary and activity log UI.
- `tests/unit/owner_report_service.spec.ts`, `tests/unit/msg2_no_staff_messages.spec.ts`, `tests/functional/owner_summary_activity.spec.ts`, `tests/browser/owner_stop1_flow.spec.ts`: unit, functional, and browser tests.

### Decisions & deviations (Stop 1)

- `D126`: standardized `ActivityCategory` enum, `Asia/Jakarta` `timestamptz` day boundaries, 30-day active-bill services report, and inclusion of passwordless walk-in accounts (`D124`) in inactive customer counts.

---

## Stop 2 — Orders, cancel, bulk move (OWN-3, MSG-1.5)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| OWN-3 (`/admin/pesanan`, `/admin/pesanan/:id`, stage/source filters, normalized phone/number/name search, customer history, single & bulk cancel, bulk move `picked_up → in_inspection` / `ready_for_collection → completed`) | PASS | `node scripts/evidence_run.ts M10a stop2-tests-3 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_orders_service.spec.ts,owner_orders.spec.ts,owner_stop2_flow.spec.ts"'` | see below |
| ORD-3, PAY-4, PAY-7 (owner cancel clears active trip & `TripService` cache, moves `paid` → `refund_due` in same tx, cancels live QRIS after commit) | PASS | `node scripts/evidence_run.ts M10a stop2-tests-3 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_orders_service.spec.ts,owner_orders.spec.ts,owner_stop2_flow.spec.ts"'` | see below |
| MSG-1.5 (`cancelled_by_shop` sent only when customer was already told: online or paid walk-in; `wa.me` fallback when `WHATSAPP_ENABLED=false`) | PASS | `node scripts/evidence_run.ts M10a stop2-tests-3 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_orders_service.spec.ts,owner_orders.spec.ts,owner_stop2_flow.spec.ts"'` | see below |

Excerpt for `OWN-3`, `ORD-3`, `PAY-4`, `PAY-7`, `MSG-1.5` (`tmp/evidence/M10a/logs/stop2-tests-3.log`):

```text
unit / OrderService owner operations (OWN-3, ORD-3, PAY-4, PAY-7, MSG-1.5) (tests/unit/owner_orders_service.spec.ts)
  ✔ listOwnerOrders filters by stage/source and searches by order number, name, and normalized phone (08/62/+62) (75.12ms)
  ✔ cancelling an active trip frees the team queue so the next trip can start immediately (OWN-3) (42.96ms)
  ✔ paid walk-in cancelled sends MSG-1.5 and moves payment to refund_due; unpaid walk-in sends nothing (OWN-3, PAY-7, MSG-1.5) (38.38ms)
  ✔ cancelling an order with a live QRIS calls Belibayar cancel after commit (PAY-4) (36.28ms)
  ✔ bulkMoveOrdersByOwner moves picked_up -> in_inspection and ready_for_collection -> completed all-or-nothing (OWN-3) (29.41ms)

functional / Owner orders routes (OWN-3) (tests/functional/owner_orders.spec.ts)
  ✔ guest, customer, and staff are refused on all /admin/pesanan* routes (169.04ms)
  ✔ owner views order list, detail with customer history, and executes single/bulk cancel & bulk move (111.01ms)

browser / Owner Stop 2 Browser Flow (OWN-3, MSG-1.5) (tests/browser/owner_stop2_flow.spec.ts)
❯ Executed 1 seeders
7:53:14 AM [vite] (ssr) connected.
  ✔ owner searches /admin/pesanan, views /admin/pesanan/:id, and cancels with zero axe violations (7s)
❯ Reverted 19 migrations (94 ms)

 PASSED 

Tests  8 passed (8)
```

### Run & view (Stop 2)

1. Sign in as owner at `/staf/masuk` and click `Pesanan` in the sidebar (`/admin/pesanan`).
2. Filter by stage or source, search by `UMC-*` order number, customer name, or phone (`08…`/`62…`/`+62…`), or select rows for bulk move / bulk cancel.
3. Click an order number (from `/admin/pesanan`, `/admin`, or `/admin/aktivitas`) to open `/admin/pesanan/:id`, review customer history, and test cancelling with a reason.

### Screens (Stop 2)

- `/admin/pesanan` at 360 px: mobile stacked layout with search bar, wrapping stage and source filter buttons, and order card showing `UMC-00014`, `Menunggu Penjemputan`, `Online`, and `belum daftar` badge (`tmp/evidence/M10a/screenshots/owner_orders_360.png`).
- `/admin/pesanan` at 1440 px: owner sidebar with `Pesanan` active, horizontal search & filter bars, and order row (`tmp/evidence/M10a/screenshots/owner_orders_1440.png`).
- `/admin/pesanan/:id` at 360 px: mobile stacked order detail after cancellation showing `UMC-00014`, `Dibatalkan` badge, customer/address/item/payment cards, and timeline note (`tmp/evidence/M10a/screenshots/owner_order_detail_360.png`).
- `/admin/pesanan/:id` at 1440 px: owner sidebar, order header, 2-column detail cards, and cancellation timeline entry (`tmp/evidence/M10a/screenshots/owner_order_detail_1440.png`).

### How it works (Stop 2)

- Cancel (`POST /admin/pesanan/:id/batal` or `/admin/pesanan/batal-massal`): `middleware.admin()` → `OwnerOrdersController.{cancel,bulkCancel}` → VineJS reason validation → `OrderService.cancelOrderByOwner` (locks order & `paid` payments, computes `shouldNotify` before transitioning payments, calls `transitionOrder` which clears `tripStaffId`/`tripArrivedAt`, moves `paid` → `refund_due` via `PaymentService.transitionPayment`, then after commit calls `TripService.clearPlanCache()`, `PaymentService.cancelLiveQrisPayments()`, and sends `cancelledByShopText` via `WhatsAppService` or returns `whatsappMessageUrl`).
- Bulk move (`POST /admin/pesanan/pindah-massal`): `middleware.admin()` → `OwnerOrdersController.bulkMove` → `OrderService.bulkMoveOrdersByOwner` (all-or-nothing transaction calling `transitionOrder` per order for `picked_up → in_inspection` or `ready_for_collection → completed`, then `TripService.clearPlanCache()`).

### Code tour (Stop 2)

- `app/services/whatsapp_service.ts`, `app/helpers/order_messages.ts`: `'cancelled_by_shop'` `MessageKind` and `cancelledByShopText` (`MSG-1.5`).
- `app/validators/order_validator.ts`: `ownerCancelOrderValidator`, `ownerBulkCancelOrdersValidator`, `ownerBulkMoveOrdersValidator`.
- `app/models/order_event.ts`: added `actor` `belongsTo` relation.
- `app/services/order_service.ts`: `listOwnerOrders`, `getOwnerOrderDetail`, `cancelOrderByOwner`, `bulkCancelOrdersByOwner`, `bulkMoveOrdersByOwner`.
- `app/middleware/inertia_middleware.ts`, `app/controllers/owner_orders_controller.ts`, `start/routes.ts`: owner orders routes and `ownerCancelResults` flash.
- `inertia/pages/admin/orders/{index,show}.tsx`, `inertia/pages/admin/{dashboard,activity}.tsx`, `inertia/lib/navigation/owner_links.ts`: owner orders UI and order links.
- `tests/unit/owner_orders_service.spec.ts`, `tests/functional/owner_orders.spec.ts`, `tests/browser/owner_stop2_flow.spec.ts`: unit, functional, and browser tests.

### Decisions & deviations (Stop 2)

- `D127`: bulk cancel uses per-order transactions & results (returning per-order `wa.me` links when `WHATSAPP_ENABLED=false`), while bulk move is all-or-nothing (`picked_up → in_inspection` and `ready_for_collection → completed`); `shouldNotify` (`MSG-1.5`) is decided inside the transaction before `paid` → `refund_due`; `OrderService` resolves `PaymentService` & `TripService` lazily to avoid circular DI/ESM imports.

---

## Stop 3 — Payment correction, reconciliation, seed data (OWN-4, OWN-5)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| OWN-4 (payment correction on `/admin/pesanan/:id`, required reason, sensitive activity log, `unpaid → paid` with `awaiting_payment → in_cleaning`, `PAY-4`, `PAY-7`, refuses cancelled/non-`awaiting_payment`) | PASS | `node scripts/evidence_run.ts M10a stop3-tests-2 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_payment_reconciliation.spec.ts,owner_reconciliation.spec.ts,owner_stop3_flow.spec.ts"'` | see below |
| OWN-5 (`/admin/rekonsiliasi`, 5 review flags, re-check, advance paid order, mark refunded, resolve mismatch, retry cancel, mark handled, disabled Belibayar buttons when unconfigured) | PASS | `node scripts/evidence_run.ts M10a stop3-tests-2 -- sh -c 'EVIDENCE_MILESTONE=M10a node ace test --files="owner_payment_reconciliation.spec.ts,owner_reconciliation.spec.ts,owner_stop3_flow.spec.ts"'` | see below |

Excerpt for `OWN-4`, `OWN-5` (`tmp/evidence/M10a/logs/stop3-tests-2.log`):

```text
unit / PaymentService owner correction & reconciliation (OWN-4, OWN-5, PAY-4, PAY-7) (tests/unit/owner_payment_reconciliation.spec.ts)
  ✔ correctPayment edits method/channel/amount without changing status, and sets unpaid -> paid with side effects (OWN-4) (97.08ms)
  ✔ reconciliation lists all 5 flags and executes recheck, advance, refund, mismatch, retry cancel, and mark handled (OWN-5) (107.72ms)

functional / Owner payment correction & reconciliation routes (OWN-4, OWN-5) (tests/functional/owner_reconciliation.spec.ts)
  ✔ guest, customer, and staff are refused on /admin/rekonsiliasi* and payment correction (120.45ms)
  ✔ owner views reconciliation, resolves refund_due, and corrects order payment (OWN-4, OWN-5) (96.19ms)

browser / Owner Stop 3 Browser Flow (OWN-4, OWN-5) (tests/browser/owner_stop3_flow.spec.ts)
❯ Executed 1 seeders
8:41:37 AM [vite] (ssr) connected.
  ✔ owner views reconciliation flags on /admin/rekonsiliasi, marks refund_due refunded, and corrects a payment on /admin/pesanan/:id (7s)
❯ Reverted 19 migrations (90 ms)

 PASSED 

Tests  5 passed (5)
```

### Run & view (Stop 3)

1. Run `node ace migration:fresh --seed` to populate the 5 reconciliation flag demo orders (`seed-recon-*`).
2. Sign in as owner at `/staf/masuk` and open `Rekonsiliasi` (`/admin/rekonsiliasi`) to inspect all 5 flags, click an order number to open `/admin/pesanan/:id`, and click `Koreksi` on any payment row.

### Screens (Stop 3)

- `/admin/rekonsiliasi` at 360 px: mobile stacked cards showing all 5 reconciliation flags (`Kedaluwarsa belum ditutup`, `Lunas tapi pesanan menunggu`, `Gagal dibatalkan`, `Nominal tidak cocok`, `Perlu refund`) with action buttons (`tmp/evidence/M10a/screenshots/owner_reconciliation_360.png`).
- `/admin/rekonsiliasi` at 1440 px: owner sidebar with `Rekonsiliasi` active and full-width QRIS reconciliation list with linked order numbers and customer names (`tmp/evidence/M10a/screenshots/owner_reconciliation_1440.png`).

### How it works (Stop 3)

- Payment correction (`POST /admin/pesanan/:orderId/pembayaran/:id/koreksi`): `middleware.admin()` → `OwnerOrdersController.correctPayment` → `ownerPaymentCorrectionValidator` → `PaymentService.correctPayment` (locks payment scoped by `orderId` + order, updates method/channel/amount, optionally transitions `pending`/`expired`/`failed`/`cancelled`/`cancel_failed` → `paid` via `transitionPayment` + `#advanceOrderOnPaid` when `order.status === 'awaiting_payment'`, records sensitive `ActivityLog`, and runs `#completePaidPaymentSideEffects` after commit).
- Reconciliation (`/admin/rekonsiliasi*`): `middleware.admin()` → `PaymentReconciliationController` → `PaymentService.{listReconciliationPayments,recheckQrisPayment,advancePaidOrder,markPaymentRefunded,resolveAmountMismatch,retryFailedCancel,markCancelFailedHandled}`.

### Code tour (Stop 3)

- `app/services/payment_service.ts`: extracted `#advanceOrderOnPaid` & `#completePaidPaymentSideEffects` shared across `recordCashPayment`, `applyQrisStatus`, `correctPayment`, and `resolveAmountMismatch`; added `correctPayment`, `listReconciliationPayments`, and reconciliation actions.
- `app/validators/payment_validator.ts`: `ownerPaymentCorrectionValidator`, `reconciliationNoteValidator`, `reconciliationResolveMismatchValidator`.
- `app/controllers/owner_orders_controller.ts`, `app/controllers/payment_reconciliation_controller.ts`, `start/routes.ts`: nested correction route and 7 reconciliation routes.
- `inertia/pages/admin/orders/show.tsx`, `inertia/pages/admin/reconciliation.tsx`, `inertia/lib/navigation/owner_links.ts`: correction dialog and `/admin/rekonsiliasi` UI.
- `database/seeders/order_seeder.ts`: seeded 5 demo QRIS orders covering all reconciliation flags.
- `tests/unit/owner_payment_reconciliation.spec.ts`, `tests/functional/owner_reconciliation.spec.ts`, `tests/browser/owner_stop3_flow.spec.ts`: unit, functional, and browser tests.

### Decisions & deviations (Stop 3)

- `D128`: extracted `#advanceOrderOnPaid` + `#completePaidPaymentSideEffects` in `PaymentService`; `paid_order_waiting` can be resolved both by `recheckQrisPayment` (when Belibayar keys exist) and by `advancePaidOrder` ("Lanjutkan pesanan", works even without Belibayar keys); reconciliation list shows a 30-day server-side window plus any older unresolved flagged charges.

## Known limitations / deferred

- M10a is checkpoint `a` of `0.10.0` (no version bump yet; `0.10.0` ships at the end of M10b).
- Live Belibayar sandbox 1x check (`docs/evidence/M8/EVIDENCE.md`) still awaits `BELIBAYAR_API_KEY` & `BELIBAYAR_SECRET` in `.env`.
