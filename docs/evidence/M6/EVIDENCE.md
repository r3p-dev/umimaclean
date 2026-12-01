# M6 evidence: Courier trips

Date: 2026-12-01. Base commit: `5be6ba6` (+ M6 Stop 1 changes listed below).

## Checklist (Stop 1: Backend, Photos, OSRM, TripService)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-2..STAFF-7, PHOTO-1, PHOTO-2, MSG-1.2, OWN-3 (lint, typecheck, all unit/functional/browser tests, knip) | PASS | `node scripts/evidence_run.ts M6 stop1-check-5 -- sh -c 'npm run check && npm run knip'` | see below |

## Checklist (Stop 2: Controller, Routes, Staff UI, Functional & Browser Tests)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-2..STAFF-7, PHOTO-1, MSG-1.2 (trips_controller, staff home/queues/active UI, functional + browser tests, lint, typecheck, knip) | PASS | `node scripts/evidence_run.ts M6 stop2-check-3 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt (`tmp/evidence/M6/logs/stop2-check-3.log`):

```text
> umimaclean@0.5.0 check
> node scripts/check.ts

ok   lint (35s)
ok   typecheck (13s)
ok   test (446s)

> umimaclean@0.5.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

Excerpt (`tmp/evidence/M6/logs/stop1-check-5.log`):

```text
> umimaclean@0.5.0 check
> node scripts/check.ts

ok   lint (35s)
ok   typecheck (12s)
ok   test (449s)

> umimaclean@0.5.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

## Checklist (Stop 3: End-to-End Browser Journeys & Release 0.6.0)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-2..STAFF-7, PHOTO-1, PHOTO-2, MSG-1.2, OWN-3 (end-to-end pickup/delivery/skip browser tests, timeline, activity_logs, MSG-1.2, lint, typecheck, knip, v0.6.0) | PASS | `node scripts/evidence_run.ts M6 stop3-check -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt (`tmp/evidence/M6/logs/stop3-check.log`):

```text
> umimaclean@0.6.0 check
> node scripts/check.ts

ok   lint (35s)
ok   typecheck (12s)
ok   test (593s)

> umimaclean@0.6.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

## Run & view

Stop 1 adds backend services, migrations, and the authorized proof-photo route `/foto-bukti/:id`:

```sh
node ace migration:fresh --seed
```

To test OSRM routing locally, start the Podman OSRM service (`compose.yaml` + `OSRM_URL=http://127.0.0.1:5000`); without `OSRM_URL`, `OsrmGateway` returns `null` and `TripService` falls back cleanly to scheduled order (`isOptimized: false`) and Haversine straight-line estimates (`isEstimate: true`).

## Screens

Stop 2 screenshots (captured with GPS denied and OSRM unconfigured, zero axe violations):

- `/staf` at 360 px: mobile staff home with queue counts (Jemput 2, Proses 0, Antar 1), "Tugas Berikutnya" card, and bottom nav (`tmp/evidence/M6-stop2/screenshots/staff-home-360.png`)
- `/staf` at 1440 px: desktop staff home with sidebar (`Beranda`, `Jemput`, `Antar`) and 3-column queue count grid (`tmp/evidence/M6-stop2/screenshots/staff-home-1440.png`)
- `/staf/jemput` at 360 px: mobile pickup queue showing shop fallback origin (`Toko (tanpa GPS)`), `"Urutan belum dioptimasi"` banner, and slot block with `"Mulai"` buttons (`tmp/evidence/M6-stop2/screenshots/staff-pickup-queue-360.png`)
- `/staf/jemput` at 1440 px: desktop pickup queue with `"Perbarui lokasi"` button and two waiting pickup cards (`tmp/evidence/M6-stop2/screenshots/staff-pickup-queue-1440.png`)
- `/staf/jemput/tugas` at 360 px: mobile active pickup task with `"±8,6 km · ±21 mnt"` estimate, route map, Google Maps/Waze toggle, contact buttons, item list, and camera upload (`tmp/evidence/M6-stop2/screenshots/staff-pickup-active-360.png`)
- `/staf/jemput/tugas` at 1440 px: desktop active pickup task with route map, straight-line estimate notice, recipient & items cards, and field actions (`tmp/evidence/M6-stop2/screenshots/staff-pickup-active-1440.png`)
- `/staf/antar` at 360 px: mobile delivery queue with `"Toko (tanpa GPS)"`, `"Urutan belum dioptimasi"` notice, and `"Siap Diantar"` card (`tmp/evidence/M6-stop2/screenshots/staff-delivery-queue-360.png`)
- `/staf/antar` at 1440 px: desktop delivery queue with `"Antar"` sidebar item active and `"Mulai"` button (`tmp/evidence/M6-stop2/screenshots/staff-delivery-queue-1440.png`)
- `/staf/antar/tugas` at 360 px: mobile active delivery task with route map, navigation switcher, camera upload, and required `"Nama penerima"` field (`tmp/evidence/M6-stop2/screenshots/staff-delivery-active-360.png`)
- `/staf/antar/tugas` at 1440 px: desktop active delivery task with `"Selesai Antar"` form (`tmp/evidence/M6-stop2/screenshots/staff-delivery-active-1440.png`)

Stop 3 screenshots (end-to-end skip dialog, skipped badge, and completed delivery state):

- `/staf/jemput/tugas` (skip dialog) at 360 px: mobile `"Lewati UMC-00005"` dialog with the six `STAFF-5` radio options and optional note textarea (`tmp/evidence/M6-stop3/screenshots/staff-skip-dialog-360.png`)
- `/staf/jemput/tugas` (skip dialog) at 1440 px: desktop `"Lewati UMC-00005"` dialog centered over the active pickup page (`tmp/evidence/M6-stop3/screenshots/staff-skip-dialog-1440.png`)
- `/staf/jemput` (after skip) at 360 px: mobile pickup queue showing `UMC-00005` with the `"Dilewati hari ini"` badge (`tmp/evidence/M6-stop3/screenshots/staff-pickup-skipped-360.png`)
- `/staf/jemput` (after skip) at 1440 px: desktop pickup queue showing `UMC-00005` with the `"Dilewati hari ini"` badge (`tmp/evidence/M6-stop3/screenshots/staff-pickup-skipped-1440.png`)
- `/staf/antar` (after finish) at 360 px: mobile delivery queue showing `"Tidak ada antrean antar"` empty state after completing delivery (`tmp/evidence/M6-stop3/screenshots/staff-delivery-finished-360.png`)
- `/staf/antar` (after finish) at 1440 px: desktop delivery queue showing `"Tidak ada antrean antar"` empty state and `"Pengantaran selesai."` toast (`tmp/evidence/M6-stop3/screenshots/staff-delivery-finished-1440.png`)

## How it works

- **Team-wide single active trip (`STAFF-3`, `OWN-3`)**: `orders` enforces at most one `courier_en_route` and one `in_delivery` row via the partial unique index `orders_one_active_trip_per_queue_unique`. `TripService.startTrip` checks and locks inside `db.transaction`, calls `OrderService.transitionOrder`, sets `tripStaffId`, and sends `MSG-1.2` (`courierOnTheWayText`) after commit (`MSG-3`). `OrderService.transitionOrder` clears `tripStaffId` and `tripArrivedAt` on `CANCELLED` so an owner cancellation frees the queue.
- **Arrival, finish, skip (`STAFF-4`, `STAFF-5`)**: `TripService.markArrived` records `tripArrivedAt` once per trip and appends both `OrderEvent` and `ActivityLog`. `TripService.finishTrip` stores a validated proof photo via `ProofPhotoService`, transitions to `picked_up` or `completed`, and records `deliveredToName` (echoed in `OrderEvent.note`). `TripService.skipTrip` transitions back to `awaiting_pickup` / `ready_for_delivery` with the `SkipReasonLabel` and optional note.
- **Queue ordering & cache (`STAFF-6`, `STAFF-7`)**: `TripService.listQueue` resolves the origin (staff GPS or shop `lat`/`lng` from `SettingService`), groups pickup orders into overdue first then date/slot ascending, places today's skipped stops last, orders stops via `OsrmGateway.tableDurations` (`N×N` greedy nearest-neighbor), and caches each staff member's plan in an in-memory `Map` (5 min TTL, invalidated on queue/trip mutations or >200 m origin drift).
- **Proof photos (`PHOTO-1`, `PHOTO-2`)**: `ProofPhotoService` checks file size (≤ 8 MB) and magic bytes (JPEG/PNG/WebP), writes outside `public/` under `UPLOAD_DIR`, and `ProofPhotosController` serves `/foto-bukti/:id` only to signed-in users authorized by `OrderPolicy.view` (owning customer, staff, owner).

## Code tour

- `start/env.ts`, `.env.example`: `UPLOAD_DIR`, `OSRM_URL`, `OSRM_TIMEOUT_MS` env vars.
- `app/services/setting_service.ts`, `app/validators/setting_validator.ts`, `inertia/pages/admin/settings/store.tsx`: shop `lat`/`lng` on `StoreInfoSetting` (seeded to `-6.955556443884507, 107.65394261018174`).
- `app/enums/photo_kind_enum.ts`, `app/enums/skip_reason_enum.ts`: proof photo kinds and `STAFF-5` skip reasons.
- `database/migrations/1795600000000_create_orders_table.ts`, `1795600000004_create_order_photos_table.ts`, `database/schema.ts`, `database/seeders/order_seeder.ts`: `orders` trip columns + partial unique index, `order_photos` table, and demo seed updates.
- `app/models/order.ts`, `app/models/order_photo.ts`, `app/policies/order_policy.ts`: `OrderPhoto` model, relations, and `OrderPolicy.view` allowing staff/owner.
- `app/services/proof_photo_service.ts`, `app/controllers/proof_photos_controller.ts`, `start/routes.ts`, `.adonisjs/server/controllers.ts`: proof photo storage and `/foto-bukti/:id` authorized serving.
- `app/helpers/geo.ts`, `app/helpers/order_messages.ts`, `app/services/whatsapp_service.ts`, `app/services/osrm_gateway.ts`: Haversine fallback, `MSG-1.2` message helper, and OSRM `/table` + `/route` gateway.
- `app/services/order_service.ts`, `app/services/trip_service.ts`, `start/validator.ts`: trip-state clearing on cancel, `TripService`, and validation message.
- `tests/unit/proof_photo_service.spec.ts`, `tests/unit/trip_service.spec.ts`, `tests/unit/order_messages.spec.ts`, `tests/unit/order_status.spec.ts`, `tests/functional/proof_photos.spec.ts`: Stop 1 unit and functional test coverage.
- `app/validators/trip_validator.ts`, `app/controllers/trips_controller.ts`, `start/routes.ts`, `.adonisjs/`: Stop 2 staff trip routes, controller, and VineJS validators.
- `inertia/lib/navigation/staff_links.ts`, `inertia/components/molecules/stat_card.tsx`, `inertia/lib/map/area_map.ts`, `inertia/components/organisms/trip_route_map.tsx`: Stop 2 staff nav links (`Jemput`, `Antar`) and MapLibre trip route map.
- `inertia/pages/staff/dashboard.tsx`, `inertia/pages/staff/trips/queue.tsx`, `inertia/pages/staff/trips/active.tsx`: Stop 2 mobile-first staff home, pickup/delivery queue, and active trip pages.
- `tests/functional/trips.spec.ts`, `tests/browser/staff_trips_flow.spec.ts`: Stop 2 functional trip/authorization tests and Playwright browser + axe + screenshot flow.

## Decisions & deviations

- **D116** (`docs/ARCHITECTURE.md` §7): shop `lat`/`lng` in `StoreInfoSetting`, trip columns + partial unique index on `orders`, `delivered_to_name`, and `MSG-1.2` helper.
- **D117** (`docs/ARCHITECTURE.md` §7): in-memory per-staff queue plan cache, OSRM `N×N` greedy nearest-neighbor + straight-line fallback, magic-byte photo validation in `UPLOAD_DIR`.

## Known limitations / deferred

- None for M6 (`0.6.0`). Next milestone is M7 (Workshop: `STAFF-8`..`STAFF-11`, `MSG-1.3`).
