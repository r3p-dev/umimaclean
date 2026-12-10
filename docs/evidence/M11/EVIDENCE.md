# M11 evidence: Live updates and jobs

Date: 2026-12-10. Commit: `dd1acb6` (+ uncommitted Stop 1 changes listed in `stop1-check.log`).

## Stop 1 — ORD-4 live updates

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| ORD-4: Live updates on order pages, staff queues, owner order list; channel auth; post-commit broadcast; lost SSE notice + recovery; 30 s ping; `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M11 stop1-check -- sh -c 'EVIDENCE_MILESTONE=M11 npm run check && npm run knip'` | see below |
| D134: Transmit `pingInterval: '30s'`, shared tab client, `signalOrderChanged` (`trx.after('commit', ...)`) | decision recorded | — | `docs/ARCHITECTURE.md` §7 D134 |

Excerpt for ORD-4 (`tmp/evidence/M11/logs/stop1-check.log`):

```text
> umimaclean@0.10.0 check
> node scripts/check.ts

ok   lint (45s)
ok   typecheck (16s)
ok   test (574s)

> umimaclean@0.10.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Run & view

1. Start the local dev server (`npm run dev`) after `node ace migration:fresh --seed` (see `docs/SETUP.md`).
2. Open two browser sessions:
   - Session A (customer `082111223344` / `password123`, or guest after 4-digit unlock on `/pesanan/:id`): open an active order `/pesanan/:id`.
   - Session B (staff `081200000002` / `password123`): open `/staf/proses` or `/staf/jemput` and advance that order's status.
   - Session A updates automatically via Transmit SSE + Inertia partial reload without manual refresh.
3. Also open `/staf`, `/staf/jemput`, `/staf/antar`, `/staf/proses`, `/admin/pesanan`, and `/admin/pesanan/:id` to observe live queue/list/detail updates.
4. On `/staf/proses/:id/periksa`, editing an item marks the form dirty; an incoming signal shows `"Ada pembaruan"` with a `"Muat ulang"` button instead of discarding unsaved input.
5. Blocking `/__transmit/events` in DevTools triggers `"Pembaruan langsung terputus, mencoba lagi…"` and clears automatically when restored.

### Screens

- `/pesanan/:id` (SSE blocked) at 360 px: shows the non-blocking `"Pembaruan langsung terputus, mencoba lagi…"` status banner above the order status card without horizontal overflow or axe violations (`tmp/evidence/M11/screenshots/live-disconnected-360.png`).
- `/pesanan/:id` (SSE blocked) at 1440 px: shows the full-width non-blocking `"Pembaruan langsung terputus, mencoba lagi…"` status banner above the two-column order detail grid with zero axe violations (`tmp/evidence/M11/screenshots/live-disconnected-1440.png`).

### How it works

1. **Transmit routes & auth**: `start/routes.ts` registers `/__transmit/events`, `/__transmit/subscribe`, and `/__transmit/unsubscribe` via `transmit.registerRoutes()`. `start/transmit.ts` authorizes `orders/:id` and `orders/:id/payment` via `canAccessOrderWithSession` (`app/helpers/unlocked_orders.ts`), `staff/queues` via `user.canAccessStaff()`, and `admin/orders` via `user.canAccessAdmin()`.
2. **Server broadcast**: `OrderService.transitionOrder`, `placeOnlineOrder`, `createWalkInOrder`, `WorkshopService.saveInspection` (D119 re-inspection), and non-status `PaymentService` updates call `signalOrderChanged(orderId, { status, channels }, trx)` (`app/helpers/order_signals.ts`). When given a transaction, `trx.after('commit', ...)` emits `{ orderId, status? }` (no personal data) only after commit and logs any failure with `logger`.
3. **Client subscription & reload**: `inertia/lib/transmit_client.ts` maintains one `Transmit` instance per tab (shared by `useLiveReload` and `QrisPaymentPanel`). `useLiveReload` (`inertia/lib/use_live_reload.ts`) subscribes to channels, coalesces bursts (~500 ms), reloads only the page's data props (`router.reload({ only })`), reloads once after reconnect, and shows `LiveConnectionNotice` when disconnected or when a dirty form has a pending update.

### Code tour

- `app/helpers/unlocked_orders.ts`: centralizes `unlocked_orders` session key, unlock helpers, and `canAccessOrderWithSession`.
- `app/helpers/order_signals.ts`: `signalOrderChanged` helper using `trx.after('commit', ...)` and `logger` error handling.
- `config/transmit.ts`: enables `pingInterval: '30s'` for proxy/tunnel SSE keep-alive.
- `start/routes.ts`: calls `transmit.registerRoutes()`.
- `start/transmit.ts`: authorizes `orders/:id/payment`, `orders/:id`, `staff/queues`, and `admin/orders`.
- `app/controllers/order_tracking_controller.ts`, `app/controllers/payments_controller.ts`: use `#helpers/unlocked_orders`.
- `app/services/order_service.ts`, `app/services/workshop_service.ts`, `app/services/payment_service.ts`: emit `signalOrderChanged` on status, new-order, re-inspection, and payment changes.
- `inertia/lib/transmit_client.ts`: shared per-tab `Transmit` singleton with connection/reconnect listeners and `console.error` logging.
- `inertia/lib/use_live_reload.ts`: coalesced Inertia partial reload hook with reconnect reload and dirty-form guard.
- `inertia/components/molecules/live_connection_notice.tsx`: non-blocking disconnected and `"Ada pembaruan"` notice.
- `inertia/components/molecules/qris_payment_panel.tsx`: refactored to use `getTransmitClient()`.
- `inertia/pages/customer/orders/show.tsx`, `inertia/pages/staff/dashboard.tsx`, `inertia/pages/staff/trips/queue.tsx`, `inertia/pages/staff/process/queue.tsx`, `inertia/pages/staff/process/inspection.tsx`, `inertia/pages/admin/orders/index.tsx`, `inertia/pages/admin/orders/show.tsx`: wired `useLiveReload` and `LiveConnectionNotice`.
- `tests/unit/order_signals.spec.ts`, `tests/functional/live_updates_auth.spec.ts`, `tests/browser/live_updates_flow.spec.ts`: unit, functional, and two-context browser + axe/screenshot tests.
- `docs/ARCHITECTURE.md`, `docs/SETUP.md`, `docs/PLAN.md`: updated §4.4, D134, SSE reverse-proxy note, and M11 status.

### Decisions & deviations

- **D134**: `pingInterval: '30s'` in `config/transmit.ts`, shared `Transmit` client per tab (`inertia/lib/transmit_client.ts`), centralized `unlocked_orders` helper, and `signalOrderChanged` with `trx.after('commit', ...)`.
- Also fixed a pre-existing omission in `start/routes.ts` where `transmit.registerRoutes()` had not been called when `@adonisjs/transmit` was added in M8.

### Known limitations / deferred

- Stop 2 (`PHOTO-3` `node ace photos:prune`, pruned photo placeholder, `0.11.0` bump) is pending.
