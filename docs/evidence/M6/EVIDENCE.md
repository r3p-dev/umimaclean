# M6 evidence: Courier trips

Date: 2026-12-01. Base commit: `5be6ba6` (+ M6 Stop 1 changes listed below).

## Checklist (Stop 1: Backend, Photos, OSRM, TripService)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| STAFF-2..STAFF-7, PHOTO-1, PHOTO-2, MSG-1.2, OWN-3 (lint, typecheck, all unit/functional/browser tests, knip) | PASS | `node scripts/evidence_run.ts M6 stop1-check-5 -- sh -c 'npm run check && npm run knip'` | see below |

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

## Run & view

Stop 1 adds backend services, migrations, and the authorized proof-photo route `/foto-bukti/:id`:

```sh
node ace migration:fresh --seed
```

To test OSRM routing locally, start the Podman OSRM service (`compose.yaml` + `OSRM_URL=http://127.0.0.1:5000`); without `OSRM_URL`, `OsrmGateway` returns `null` and `TripService` falls back cleanly to scheduled order (`isOptimized: false`) and Haversine straight-line estimates (`isEstimate: true`).

## Screens

Stop 1 is backend-only (no new UI pages). Staff UI pages and 360/1440 px screenshots will be added in Stop 2 and Stop 3.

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
- `tests/unit/proof_photo_service.spec.ts`, `tests/unit/trip_service.spec.ts`, `tests/unit/order_messages.spec.ts`, `tests/unit/order_status.spec.ts`, `tests/functional/proof_photos.spec.ts`: unit and functional test coverage.

## Decisions & deviations

- **D116** (`docs/ARCHITECTURE.md` §7): shop `lat`/`lng` in `StoreInfoSetting`, trip columns + partial unique index on `orders`, `delivered_to_name`, and `MSG-1.2` helper.
- **D117** (`docs/ARCHITECTURE.md` §7): in-memory per-staff queue plan cache, OSRM `N×N` greedy nearest-neighbor + straight-line fallback, magic-byte photo validation in `UPLOAD_DIR`.

## Known limitations / deferred

- Staff UI pages (`/staf`, `/staf/jemput`, `/staf/jemput/tugas`, `/staf/antar`, `/staf/antar/tugas`) and `trips_controller` are deferred to Stop 2.
- Browser tests and 360/1440 px screenshots for M6 are deferred to Stop 2 / Stop 3.
