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

- Stop 2 (`PHOTO-3` `node ace photos:prune`, pruned photo placeholder, `0.11.0` bump) was completed in Stop 2 below.

---

## Stop 2 — `PHOTO-3` pruning job, QRIS live test, and `0.11.0` release

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| PAY-2, D122: QRIS live settlement on `/pesanan/:id/bayar` without manual reload (fixes M8/M9 missing `transmit.registerRoutes()`) | PASS | `node scripts/evidence_run.ts M11 stop2-check -- sh -c 'npm run check && npm run knip'` | see below |
| PHOTO-3: `node ace photos:prune` deletes files > 90 days, keeps records, idempotent | PASS | `node scripts/evidence_run.ts M11 photos-prune-cli -- sh -c 'node ace migration:fresh --seed && node ace photos:prune && node ace photos:prune'` | see below |
| PHOTO-3, NFR-2: Pruned photo placeholder on `/admin/pesanan/:id` + full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M11 stop2-check -- sh -c 'npm run check && npm run knip'` | see below |
| D135: Chunked `pruneOldPhotos`, file-first delete, non-zero exit only on unexpected error | decision recorded | — | `docs/ARCHITECTURE.md` §7 D135 |

Excerpt for `photos:prune` CLI (`tmp/evidence/M11/logs/photos-prune-cli.log`):

```text
{"level":40,"time":1797047009355,"pid":10570,"hostname":"fedora","name":"umimaclean","photoId":1,"diskPath":"orders/10/seed-old-pickup.jpg","msg":"Proof photo file already missing during prune"}
[ info ] Pembersihan foto bukti selesai: 0 dihapus, 1 sudah hilang.
[ info ] Pembersihan foto bukti selesai: 0 dihapus, 0 sudah hilang.

exit 0
```

Excerpt for `npm run check && npm run knip` (`tmp/evidence/M11/logs/stop2-check.log`):

```text
> umimaclean@0.11.0 check
> node scripts/check.ts

ok   lint (44s)
ok   typecheck (16s)
ok   test (557s)

> umimaclean@0.11.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Run & view (Stop 2)

1. Reset and seed the database (`node ace migration:fresh --seed`), which creates one `OrderPhoto` older than 90 days on the first completed order.
2. Run `node ace photos:prune` once (prunes/marks the expired photo) and a second time (prints `0 dihapus, 0 sudah hilang` and exits 0).
3. Sign in as owner (`081298765432` / `password123`) and open that completed order at `/admin/pesanan/:id`: the "Foto Bukti" section shows `"Penjemputan: Foto dihapus otomatis setelah 90 hari"` instead of a broken link.
4. For QRIS live updates (`PAY-2`), open `/pesanan/:id/bayar` for an `awaiting_payment` order and settle the pending QRIS charge via `PaymentService` / webhook; the panel reloads via `orders/:id/payment` and displays `"Pembayaran Lunas"`.

### Screens (Stop 2)

- `/admin/pesanan/:id` (pruned photo) at 360 px: shows the dashed placeholder `"Penjemputan: Foto dihapus otomatis setelah 90 hari"` inside the "Foto Bukti & Riwayat Pelanggan" card with zero horizontal overflow and zero axe violations (`tmp/evidence/M11/screenshots/pruned-photo-360.png`).
- `/admin/pesanan/:id` (pruned photo) at 1440 px: shows the same placeholder pill inside the two-column owner order detail layout with zero axe violations (`tmp/evidence/M11/screenshots/pruned-photo-1440.png`).

### How it works (Stop 2)

1. **Pruning job**: `commands/photos_prune.ts` (`node ace photos:prune`) calls `ProofPhotoService.pruneOldPhotos(now)`. The method queries `order_photos` where `pruned_at IS NULL AND created_at < now - 90 days` in chunks of 100 ordered by `id`, unlinks each file from `UPLOAD_DIR` first (logging `logger.warn` and counting `missing` on `ENOENT`; rethrowing other errors so the command exits non-zero), then sets `pruned_at = now` while keeping the `order_photos` row.
2. **Photo route & UI**: `ProofPhotoService.openForServing` returns HTTP 404 without touching disk when `pruned_at` is set; `admin/orders/show.tsx` renders `"Foto dihapus otomatis setelah 90 hari"` when `photo.hasFile` is `false`.

### Code tour (Stop 2)

- `app/services/proof_photo_service.ts`: added chunked `pruneOldPhotos(now)` method.
- `commands/photos_prune.ts`: added `node ace photos:prune` Ace command.
- `inertia/pages/admin/orders/show.tsx`: added 90-day pruned photo placeholder when `!photo.hasFile`.
- `database/seeders/order_seeder.ts`: added one seeded `OrderPhoto` created 95 days ago.
- `tests/unit/proof_photo_service.spec.ts`, `tests/browser/photos_prune_flow.spec.ts`, `tests/browser/payments_flow.spec.ts`, `tests/unit/msg2_no_staff_messages.spec.ts`: unit tests for `pruneOldPhotos`, browser test + screenshots for the placeholder, browser test for live QRIS settlement via Transmit, and Sunday guard in `MSG-2` test.
- `docs/ARCHITECTURE.md`, `docs/SETUP.md`, `docs/PLAN.md`, `CHANGELOG.md`, `package.json`, `package-lock.json`: recorded D134 update & D135, manual job commands in `SETUP.md`, M11 done / M12 handoff, and `0.11.0` bump.

### Decisions & deviations (Stop 2)

- **D134 (updated)**: Noted that `transmit.registerRoutes()` was missing in M8/M9, so live QRIS updates on `/pesanan/:id/bayar` and `/staf/transaksi/:id/bayar` could not reach a real browser until Stop 1; now verified end-to-end by `payments_flow.spec.ts`.
- **D135**: Chunked (100 rows) file-first pruning with `ENOENT` warning + non-zero exit only on unexpected errors.

### Known limitations / deferred (Stop 2)

- Systemd timer units for `payments:remind` and `photos:prune` come with the production `Containerfile` in M12 (`docs/ARCHITECTURE.md` §6.5).
- Live Belibayar sandbox 1x check in `docs/evidence/M8/EVIDENCE.md` still awaits `BELIBAYAR_API_KEY` and `BELIBAYAR_SECRET` in `.env`.
