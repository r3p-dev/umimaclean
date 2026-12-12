# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-12

The version the business can use: every requirement in the approved plan plus the hardening milestone (M12). From here on, every schema change is a new migration.

### Added

- Production image: `Containerfile` (two stages, Node 24 LTS pinned by digest, runs as the non-root `node` user, `HEALTHCHECK` on liveness) and `.containerignore` (`D142`).
- Health probes: `GET /health/live` (liveness, used by the container health check) and `GET /health/ready` (disk, heap and database checks from `start/health.ts`, answering check names and statuses only), served before the session middleware so a probe leaves no session (`D143`).
- Production units in `deploy/`: one Quadlet pod with the app, PostgreSQL + PostGIS, OSRM and `cloudflared` on loopback, so per-IP limits see the real client IP; systemd timers for `payments:remind` (every 15 minutes) and `photos:prune` (daily); `deploy/create_database.sql` (`D144`).
- `docs/SETUP.md` §5 Production: zero to running, secrets and environment, Belibayar whitelist and webhook, checks (including the client IP through the tunnel), daily backup and restore, updates, the PostGIS 3.7 upgrade, teardown, Cloudflare zone settings.
- `scripts/belibayar_sandbox_check.ts`: one live sandbox charge, simulated payment and inquiry, printing field names and statuses only.
- Enforced Content Security Policy with a per-request nonce (`D140`); browser tests fail on any violation and on React hydration or nesting errors.
- Browser journeys for every role (guest, customer with WhatsApp off and on, staff, owner), axe at 360 and 1440 px on every page route, and a keyboard pass (`NFR-2`).
- Self-review of ARCHITECTURE §1.2 and NFR-1…NFR-7 with tests for every rate limit, NFR-4 outages and NFR-6 Indonesian text; tests run on a fixed clock that keeps moving (`D136`).
- Production refuses to start half-configured (`D139`).

### Changed

- PostgreSQL 18.7 with PostGIS 3.7 (`postgis/postgis:18-3.7`) in `compose.yaml` and production (`D3`).
- The production seed creates only the owner (with a one-time random password) and the reference data, once; never demo accounts or orders (`D145`).
- Refused actions reach the user as Indonesian toasts on the same page (`D138`); the Belibayar customer email is a keyed hash (`D137`).
- The QRIS code is drawn only from `qr_content`; `qr_url` is offered as a link when the content is missing.
- Queries of one request run one after another (`D141`).

### Fixed

- `Note` rendered block content inside a `<p>` (hydration error on the customers page); tab panels without focusable content had no focus ring.
- The browser suite could hang after its last test on open SSE connections; it now closes them and gives each browser test 60 seconds.

## [0.11.0] - 2026-12-12

### Added

- Live order, queue, and payment updates (`ORD-4`, `PAY-2`, `D134`):
  - Registered Transmit routes (`transmit.registerRoutes()` in `start/routes.ts`, fixing a pre-existing M8/M9 omission) and enabled `pingInterval: '30s'` in `config/transmit.ts` for proxy/tunnel SSE keep-alive, with reverse-proxy compression/buffering notes in `docs/SETUP.md` and `docs/ARCHITECTURE.md`.
  - Centralized `unlocked_orders` session helpers (`app/helpers/unlocked_orders.ts`) and channel authorization in `start/transmit.ts` (`orders/:id`, `orders/:id/payment`, `staff/queues` via `canAccessStaff()`, `admin/orders` via `canAccessAdmin()`).
  - Added `signalOrderChanged` (`app/helpers/order_signals.ts`) using `trx.after('commit', ...)` for `OrderService.transitionOrder`, new orders (`placeOnlineOrder`, `createWalkInOrder`), `D119` re-inspection (`WorkshopService.saveInspection`), and non-status `PaymentService` updates.
  - Added shared per-tab `Transmit` client (`inertia/lib/transmit_client.ts`), `useLiveReload` hook (`inertia/lib/use_live_reload.ts` with ~500 ms burst coalescing, reconnect reload, and dirty-form guard), and `LiveConnectionNotice` (`"Pembaruan langsung terputus, mencoba lagi…"` / `"Ada pembaruan"`) across customer, unlocked guest, staff, and owner pages, refactoring `QrisPaymentPanel` to share the same connection.
  - Added unit, channel authorization, two-context live reload, disconnected-notice axe/screenshot, and QRIS live settlement browser tests (`payments_flow.spec.ts`).
- Proof photo 90-day pruning job (`PHOTO-3`, `D135`):
  - Added chunked `ProofPhotoService.pruneOldPhotos` (100 rows ordered by `id`, deleting the file first, logging missing files with `logger.warn`, setting `pruned_at`, keeping records, idempotent) and `node ace photos:prune` (`commands/photos_prune.ts`).
  - Added `"Foto dihapus otomatis setelah 90 hari"` placeholder in `admin/orders/show.tsx` when `hasFile` is `false`, plus a seeded >90-day `OrderPhoto` in `OrderSeeder`.

## [0.10.0] - 2026-12-10

### Added

- Owner payment correction (`OWN-4`, `PAY-4`, `PAY-7`, `D128`, `D129`) on `/admin/pesanan/:id`: edit method, channel, and amount, or mark unpaid payments (`pending`, `expired`, `failed`, `cancelled`, `cancel_failed`) as `paid` (cancelling `pending` QRIS at Belibayar first with `409` on failure/unconfigured, moving `awaiting_payment → in_cleaning`, cancelling remaining live QRIS, and sending walk-in `MSG-1.1`), with required reason and sensitive activity log.
- Owner QRIS reconciliation (`/admin/rekonsiliasi`, `OWN-5`, `D128`): 30-day QRIS window plus unresolved flagged charges (`refund_due`, `cancel_failed`, `amount_mismatch`, `paid_order_waiting`, `pending_expired`) with re-check, advance order, mark refunded, resolve mismatch (accept or refund), retry cancel, and mark handled actions (plus demo fixtures in `OrderSeeder`).
- Owner orders console (`/admin/pesanan`, `/admin/pesanan/:id`, `OWN-3`, `ORD-3`, `PAY-4`, `PAY-7`, `MSG-1.5`, `D127`): stage/source filters, normalized phone/name/`UMC-*` search, server-side pagination, order detail with customer order history and `"belum daftar"` indicator, single & bulk cancel (clearing active trips + `TripService` cache, moving `paid` → `refund_due`, cancelling live QRIS after commit, and sending `cancelledByShopText` or `wa.me` links only when the customer was already notified), all-or-nothing bulk move (`picked_up → in_inspection`, `ready_for_collection → completed`), and order links from `/admin` & `/admin/aktivitas`.
- Owner activity log (`/admin/aktivitas`, `OWN-1`, `D126`): standardized `ActivityCategory` enum (`auth`, `order`, `payment`, `service`, `setting`, `area`, `account`, `cost`) with Indonesian labels, fixed missing `orderId` on `OrderService.transitionOrder` and `TripService.markArrived`, category filter, sensitive flags, server-side pagination, and customer-action exclusion.
- Owner dashboard summary (`/admin`, `OWN-2`, `D126`): real-time Asia/Jakarta today metrics (revenue, paid transactions, orders created, average per transaction), 30-day active-bill services report, inactive customer count (configurable `inactive_customer_days` setting, default 60, including walk-in accounts), and latest 10 staff activity entries.
- `MSG-2` test coverage proving all WhatsApp `MessageKind` triggers send only to customer phones, never to staff or owner phones.
- Store settings rest (`/admin/pengaturan/toko`, `OWN-8`, `PAY-5`): QRIS/cash payment method toggles and `30/60/90/180`-day customer inactivity threshold, logged under `ActivityCategory.SETTING`.
- Staff accounts management (`/admin/pengaturan`, `OWN-10`, `ACC-5`): create, edit name, reset temporary password, change phone without OTP, deactivate/reactivate (with active-trip guard, all-user phone uniqueness check, and `ACC-5` session/token clearing), and `last_seen_at` display.
- Staff 7-day work history (`/staf/riwayat`) and docked mobile menu sheet (`StaffMenuSheet`, `STAFF-16`, `D130`), sharing `STAFF_NAVIGATION` and `inertia/lib/staff/map_app.ts`.
- Owner customers page (`/admin/pelanggan`, `OWN-6`, `OWN-14`, `MSG-1.6`, `D131`): paid-order aggregates, money held (`refund_due` + `amount_mismatch`), primary area, mutually exclusive segments (`Baru (30 hari)`, `Aktif`, `Tidak aktif`) matching `/admin` summary counts, masked phones (`ACC-1`), `"Belum daftar"` badge, moved customer password reset card (`D118 (3)`), and come-back reminder (`ReminderService` serialized 5–15 s background sender when `WHATSAPP_ENABLED=true`, or `<a href={wa.me}>` + `keepalive` POST when `false`, recorded on `users.last_reminded_at`).
- Reports & operating costs (`/admin/laporan`, `OWN-11`, `D133`): period picker, daily revenue bars, top services, payment mix (QRIS vs Tunai), money received, `operating_costs` CRUD (`CostCategory`: `rent`, `salary`, `materials`, `utilities`, `other`), and net profit matching `/admin` today revenue.
- Excel exports (`/admin/ekspor/{pesanan,pelanggan,laporan,aktivitas}`, `OWN-12`, `D133`) via `write-excel-file` (`4.1.10`) with phones masked via `maskPhone`.

### Changed

- Walk-in customer accounts (`D132`, superseding null-password rules in `D124`): restored `users.password` `NOT NULL`, creating walk-in accounts as `is_active = false` with a random unshared password, activated on registration (`GUEST-13`) and treated as unregistered by `User.isRegistered()`, `User.isPhoneTaken()`, sign-in (`ACC-3`), and forgot-password (`GUEST-12`).

## [0.9.0] - 2026-12-10

### Added

- Walk-in intake (`/staf/transaksi`, `STAFF-12`, `STAFF-13`, `STAFF-15`, `GUEST-7`): phone lookup with primary address auto-fill, item count steppers (shoes, bags, helmets), store collection or delivery (saved primary or typed pin inside active area), 1–3 intake photos, `localStorage` draft persistence, and inspection redirect.
- Passwordless walk-in customer accounts (`D124`, superseding `D123 (1)–(2)`): `users.password` nullable (`User.isRegistered()`), `orders.user_id` `NOT NULL`, registration (`/daftar` with `WHATSAPP_ENABLED` on or off) completes the passwordless account (`GUEST-13`), phone change merges orders/addresses and deletes the walk-in account (`CUST-13`), and sign-in (`ACC-3`), forgot-password (`GUEST-12`), and owner reset (`D118`) refuse passwordless accounts.
- Walk-in counter payment (`/staf/transaksi/:id/bayar`, `STAFF-14`, `GUEST-8`, `GUEST-9`, `PAY-1`, `PAY-4`, `PAY-5`, `D125`): cash input with live change and QRIS display via shared `QrisPaymentPanel` with live Transmit updates (`D122`), `walkInReceivedText` (`MSG-1.1`) sent once after payment becomes `paid` (silent when `WHATSAPP_ENABLED=false` per `D123`), and `/staf/proses` Bayar tab linking walk-in rows to `/staf/transaksi/:id/bayar`.

## [0.8.0] - 2026-12-02

### Added

- Belibayar Direct API v1 QRIS payments (`PAY-1`..`PAY-5`, `PAY-7`, **D120**): `payments` table with partial unique `paid` index (`payments_one_paid_per_order_unique`), `Payment` model, `PAYMENT_TRANSITIONS` state machine, and `PaymentService` calling Belibayar directly via `fetch` + `node:crypto` HMAC-SHA256.
- Customer payment & receipt pages (`CUST-10`, `CUST-11`): `/pesanan/:id/bayar` (self-rendered QRIS via `qrcode`, countdown from `expired_at`, "Cek status", "Buat QR baru", unavailable notice when unconfigured), `/pesanan/:id/struk` (only for `completed` orders), and Bayar/Struk actions on `/pesanan/:id`.
- Belibayar webhook handler (`POST /webhooks/belibayar`, CSRF-exempt): verifies `X-Belibayar-Signature` in constant time, ignores `withdrawal.*` events, confirms status via inquiry, checks amount == active bill total, and processes idempotently.
- Staff counter cash payment (`POST /staf/proses/:id/tunai`) with "Terima Tunai" dialog on `/staf/proses`, automatic cancellation of live QRIS charges on cash payment or re-inspection (`PAY-4`), and populated `receipt.payment` on `/staf/cetak/:id/struk`.
- Payment reminders (`PAY-6`): `orders.last_payment_reminded_at` migration and `node ace payments:remind` (24h after bill, then every 2 days, 10:00–15:00 Asia/Jakarta, online-only, skips `amount_mismatch`, retries failed sends).

### Changed

- Renamed `TurnstileGateway`, `OsrmGateway`, and `FakeTurnstileGateway` to `TurnstileService`, `OsrmService`, and `FakeTurnstileService` for naming consistency.

## [0.7.0] - 2026-12-02

### Added

- Workshop queue (`/staf/proses`, `STAFF-8`): oldest-first tabs for inspection (`Periksa`), payment (`Bayar`), washing (`Cuci`), and store collection (`Ambil`), with `Proses` in staff navigation and linked from `/staf`.
- Inspection & billing (`/staf/proses/:id/periksa`, `STAFF-9`, `SVC-3`, `MSG-1.3`, **D119**): `picked_up → in_inspection` start action, customer declared items preserved for comparison (`order_items.phase`), 1–60 inspected items with 1 active main service and 0–10 add-ons per kind, `"mulai dari"` price raising logged to `activity_logs`, immutable `bills`/`bill_lines` price snapshots, in-place bill replacement on re-inspection while `awaiting_payment`, and `MSG-1.3` (`billReadyText` via Fonnte when `WHATSAPP_ENABLED=true` or prefilled `wa.me` buttons via `whatsappMessageUrl` when `false`).
- Washing (`/staf/proses/:id/cuci`, `STAFF-10`): required `PhotoKind.WASHING` proof photo, marks inspected items washed (`washed_at`), and transitions `in_cleaning` to `ready_for_delivery` or `ready_for_collection` by `return_method`.
- In-store collection & thermal printing (`STAFF-11`): `POST /staf/proses/:id/serahkan` (`ready_for_collection → completed`), `/staf/cetak/:id/label` thermal label, and `/staf/cetak/:id/struk` bill receipt (pre-M8 bill view).
- Updated `OrderSeeder` with `return_method`, `inspected` items, and active `bills`/`bill_lines` for workshop statuses.

## [0.6.1] - 2026-12-01

### Added

- `WHATSAPP_ENABLED` env flag (default `true`): when `false`, disables Fonnte calls and OTP flows so registration (`/daftar`) and phone change (`/profil/nomor`) complete with password verification, `/lupa-kata-sandi` offers a `"Hubungi admin"` `wa.me` link to `ADMIN_PHONE` (or `store.whatsapp`), OTP/reset routes redirect to `/lupa-kata-sandi`, and staff pickup screens (`/staf/jemput`, `/staf/jemput/tugas`) expose prefilled `wa.me` buttons for `MSG-1.1` and `MSG-1.2` via `whatsappMessageUrl`.
- Owner temporary customer password reset on `/admin` (`POST /admin/pelanggan/reset-kata-sandi`): generates a one-time 10-character password, revokes all customer sessions and remember-me tokens, and records a sensitive `customer.password_reset` entry in `activity_logs`.
- Both `WHATSAPP_ENABLED` and `TURNSTILE_ENABLED` documented in `.env.example`; `/privasi` hides Fonnte and Turnstile notices when their respective flags are `false`.

### Changed

- Updated dependencies within existing semver ranges (`@adonisjs/cors` `>= 3.0.1`, `@adonisjs/http-server` `>= 9.3.2`, `@adonisjs/assembler` `>= 8.6.2`).
- Added AdonisJS performance opt-ins: `json.maxDepth: 32` in `config/bodyparser.ts` and `prefixes` in `config/static.ts` so non-asset routes skip filesystem lookups.

## [0.6.0] - 2026-12-01

### Added

- Staff home (`/staf`): live counts per queue (`Jemput`, `Proses`, `Antar`), prioritized "Tugas Berikutnya" card (active held task → pickup → workshop → delivery), and team-wide active trip summary.
- Courier queues (`/staf/jemput`, `/staf/antar`) and navigation links: automatic device GPS with "Perbarui lokasi" and shop-origin fallback (`StoreInfoSetting` `lat`/`lng`), pickup blocks ordered overdue-first then date/slot, greedy nearest-neighbor ordering via self-hosted OSRM (`/table`) with per-staff in-memory cache, skipped-today stops placed last, and `"Urutan belum dioptimasi"` notice when OSRM is unavailable.
- Team-wide active trip locking (`orders_one_active_trip_per_queue_unique`): at most one active pickup and one active delivery across the team, visible holder name, and authorization restricting arrival/finish/skip to the holder or owner; owner cancellation frees the active trip slot.
- Active trip pages (`/staf/jemput/tugas`, `/staf/antar/tugas`): MapLibre route map with OSRM `/route` line or straight-line `"±"` estimate, Google Maps / Waze navigation toggle remembered on the device, call & WhatsApp links, item list, one-time `"Tandai sudah tiba"` logged to timeline and activity log, `"Lewati tugas"` dialog with listed reasons and optional note, and `"Selesai"` with required proof photo (plus recipient name `delivered_to_name` on delivery).
- Proof photo storage & authorized serving (`/foto-bukti/:id`): validates JPEG/PNG/WebP magic bytes and 8 MB limit, stores outside `public/` under `UPLOAD_DIR`, and serves only to signed-in users authorized by `OrderPolicy.view` (owning customer, staff, owner).
- WhatsApp `"courier on the way"` notification (`MSG-1.2`) sent after commit when a pickup trip starts, with tracking link and no staff name.

## [0.5.0] - 2026-12-01

### Added

- Online ordering (`/pesan` and `/pesan/konfirmasi`): pick pickup and delivery addresses, pickup date and slot, declare shoes and bags (type, brand, size), review the summary, and place an order; double submit creates one order.
- Customer home (`/beranda`): welcome guide for new customers, active order panel with stage progress and "Lihat semua pesanan (n)" when more than one is active, quick-order shortcut, and recent completed orders with "Pesan lagi".
- Customer order history (`/pesanan`, nav label "Riwayat"): newest-first list with status filter (`Aktif`, `Selesai`, `Dibatalkan`) and order-number search.
- Order detail (`/pesanan/:id`) and guest 4-digit unlock: owning customers see status, stage progress, timeline, addresses, declared items, and can cancel while `awaiting_pickup` (reason 3–200 characters, no WhatsApp message); guests and non-owners unlock with the last 4 digits of the recipient phone for the current session (rate-limited at 5/15m per IP and per order, 20/24h per order, uniform error) and view the detail without cancel.
- WhatsApp order-received message (`MSG-1.1`) now includes the order tracking link (`Ikuti pesanan: …/pesanan/<id>`); a failed message never stops the order.
- The development database has demo orders across statuses.

### Fixed

- Editing an address no longer sends the whole address (recipient name, phone, address text) along with the map's coverage check; only the pin is sent.

### Changed

- Signed-in users visiting `/` redirect to their role home (`/beranda` for customers, `/staff` for staff, `/owner` for owner); customer pages share a unified `CustomerLayout` and `max-w-6xl` container; logout uses destructive red styling; the signed-in devices card is removed from `/profil`.
- A pickup slot that still has orders waiting to be picked up can no longer be deleted, re-timed or copied over; it can be switched off or get another capacity.

## [0.4.2] - 2026-11-24

### Changed

- Adding or editing an address is one page: Kontak (recipient name and WhatsApp), Alamat ("Nama jalan, gedung, no. rumah", "Detail lainnya" and the map), then "Tandai sebagai" and "Jadikan alamat utama".
- "Nama jalan, gedung, no. rumah" is also the place search: type a street, choose a suggestion, and the field gets its full name (e.g. "Jalan Dipatiukur, Lebakgede, Coblong") while the pin moves there; then add the house number in the same field without the suggestions coming back.
- "Detail lainnya (cth: blok / unit no., patokan)" replaces the separate landmark field.
- Only "Masuk area layanan" or "Di luar area layanan" shows under the map; the street, kelurahan, kecamatan and kota under the pin are stored with the address when it is saved.
- On a phone the form shows a still map preview that scrolling never moves; "Atur pin" or a tap on it opens "Ubah lokasi": the chosen address with the kecamatan and kota under the pin, the map, the location button and "Konfirmasi". The back arrow keeps the old pin. On a wider screen the map moves inside the form.
- Every dialog's close button is larger (44 px) and easier to tap.
- Place search always needs a search term; the list of places near the pin without one is gone.
- The ⓘ map credits button is larger (44 px) and easier to tap.

### Fixed

- The coverage check under the map no longer repeats endlessly after the map changes size.

## [0.4.1] - 2026-11-24

### Changed

- Map credits fold into a small ⓘ button in the corner of every map and open in full when pressed; the OpenStreetMap and district boundary credits stay on every map.
- "Gunakan lokasi saya" is a round button on the address map; it still disappears when location is refused or unavailable.
- The arrow buttons on the address map are gone: tap or click a spot on the map to move the pin there, or use the arrow keys while the map has focus.
- "Alamat lengkap" is also the place search: type a street or place and pick a suggestion to move the map; the text you typed is kept and saved. House numbers, RT/RW and anything after the first comma are left out of the search.

### Fixed

- After a save is refused because the pin is outside the service area, the error disappears as soon as the pin moves, and the coverage line under the map speaks for the new point.

## [0.4.0] - 2026-11-24

### Added

- Customers save up to three addresses on Profil → Alamat: label, recipient, address text, landmark and a map pin; one is the primary, any can be made primary, and deleting the primary makes the newest remaining one primary (CUST-2, CUST-3, CUST-14).
- The address map keeps the pin in the centre: drag the map or use the arrow buttons, and the server says after each stop whether the pin is inside the service area; saving checks it again (AREA-4).
- "Gunakan lokasi saya" moves the pin to the device's location; when location is refused or unavailable the button goes away and the pin is placed by hand (CUST-3).
- Search for a street or place by name above the address map, forgiving spaces, small typos and words like "jalan", "gang" or "komplek"; the list also shows places near the pin, and the street and kelurahan under the pin are named (MAP-1).
- An address whose kecamatan is turned off later stays saved and is marked "Di luar area layanan" (D82).

- `node ace osm:import <YYMMDD>` (development): loads the street and place data for address search from a dated monthly OpenStreetMap snapshot of Java, clipped to the service areas plus 5 km, and writes the file production loads with two documented commands; a bad import is undone by loading the previous file.
- Maps from the self-hosted base map, with the OpenStreetMap and district boundary credits always visible (MAP-2, AREA-1).
- The owner's service area page shows the districts on a map, active ones filled and outlined, inactive ones dashed (OWN-9).
- The landing hero says whether a kecamatan is served: type its name and read one line back, limited to 60 checks per minute per IP (GUEST-1, AREA-4).
- Opening hours per day and a temporary closure in the store settings; the landing says whether the shop is open now, and the footer lists the week (OWN-8, GUEST-1).
- In development, a map without its base map says why (setting empty or file missing, or a failed load).

### Changed

- Opening hours use a 24-hour clock in every browser language, and a temporary closure has a start and an end: the landing shows it only in between, then the normal hours resume (OWN-8, GUEST-1).
- An error while reading the store settings for a page is logged, and fails the page in development and tests instead of silently using the defaults.
- Pickup dates follow the opening hours and the temporary closure, with no separate pickup days to keep in step (SLOT-1, OWN-8).
- The landing hero checks a kecamatan as you type, in a card with the order button, and the price list comes after "Cara kerja" (GUEST-1).
- The store settings page is reorganised: shop profile, opening hours with a copy-Monday button, pickup slots with a capacity stepper, and the temporary closure in its own card (OWN-8).

- Pickup slots are set per weekday on their own settings page: add, switch off, change capacity, delete, and copy a day to the other open days; times are checked for order and overlaps (SLOT-2, OWN-8).
- The settings pages use a side navigation (Toko, Slot penjemputan, Area layanan) instead of tabs, and the owner sidebar has one "Pengaturan" entry.
- The landing header and footer list "Cara Kerja" before "Layanan & Harga", in the order of the sections.

- Signing out sits in the same places for every role: the "Akun" card at the bottom of Profil, and the desktop side nav for staff and owner; customers use an account menu in the header.
- Phones get compact rows: one line per pickup slot and per service, with edit and delete in a ⋯ menu; adding a slot opens a bottom sheet and the service form takes the full screen.
- The area list can show only active or inactive kecamatan, with a smaller map preview; the staff queue uses the owner's summary cards.

- The "Keluar dari perangkat lain" button is gone; every device signs out with "Keluar", and a password reset, password change or phone change still signs out the other devices (ACC-4, ACC-5).
- Staff and the owner change their own name and phone on the same Profil pages as customers; changing a phone, for every role, asks the current password before the code to the new number (ACC-6, D108).

### Fixed

- A long name on the Profil card wraps instead of being cut next to "Ubah".
- A phone change returns to the Profil it started from, also for the owner in the staff area, and "Ganti nomor" on the code page opens that same form instead of the customers' one.
- A service saved without any item kind is refused with the Indonesian message instead of VineJS's English one.

## [0.3.2] - 2026-11-17

### Changed

- A price list tab with a "mulai dari" price says under its list that such prices are confirmed after
  the items are inspected (GUEST-1, STAFF-9).

### Fixed

- The demo accounts printed after seeding in development show the owner number the seeder created,
  including one set with `ADMIN_PHONE`.

## [0.3.1] - 2026-11-17

### Changed

- Service areas are checked against the district boundaries at their full source resolution instead of
  a simplified copy, so pins near a district border are judged correctly (AREA-1, AREA-4).
- A pin exactly on the border between an active and an inactive district counts as covered, every time
  (AREA-4).
- The seeders run in a fixed order from one index seeder, and the demo accounts are printed only in
  development.
- `npm test` no longer changes committed files: screenshots go to `tmp/screenshots/`, and evidence
  folders are written only when `EVIDENCE_DIR` is set, never overwriting a file.
- The landing price list shows one tab per item kind with a list of prices, the add-ons in one card
  and the helmet store-only note in the helmet tab; the explanatory texts above it are gone (GUEST-1,
  SVC-4).
- Rate limits for the coverage check (60 per minute per IP) and place search (30 per minute per user)
  added to the requirements; M4 split into M4a and M4b.

## [0.3.0] - 2026-11-17

### Added

- Services & pricing catalog with main and addon types, item kinds (shoes, bags, helmets), IDR prices,
  estimated turnaround days, "mulai dari" flags, descriptions, and display ordering (SVC-1, SVC-2, SVC-3).
- Soft deletion and active status toggling for services; soft-deleted services preserve historical order
  references and cannot be toggled back on (SVC-2).
- Helmet services shop-only restriction: helmet cleaning is available exclusively via walk-in drop-off at
  the workshop (SVC-4).
- 22 seeded services matching the PRD specification table exactly, verified by unit tests (SVC-5).
- Owner services management dashboard at `/admin/layanan` with desktop table and mobile cards, real-time
  search, category/type filter pills, switch toggles, bulk activation/deactivation bar, and modal dialogs
  for adding, editing, and soft-deleting services (OWN-7).
- Public landing page pricing schedule (`/#harga`) with category filter pills, transparent pricing guide
  callout, helmet walk-in alert, and responsive service cards (GUEST-1).
- 64 subdistrict coverage boundaries (Kota Bandung: 30, Kota Cimahi: 3, Kabupaten Bandung: 31) processed
  from official OCHA COD-AB data (CC BY-IGO 3.0), seeded with initial active set of 43 active and 21
  inactive districts (AREA-1, AREA-2).
- Owner service area dashboard at `/admin/pengaturan/area` with districts grouped by city/regency,
  search filter, summary active badges, and per-district switch toggles; client-side maps deferred to
  M4 without placeholders (D33, D73, AREA-3, OWN-9).
- Server-side point-in-polygon coverage check service (`AreaService.checkCoverage`) utilizing PostGIS
  spatial indexing with unit tests covering active, inactive, outside, and boundary coordinates (AREA-4).
- Key-value `settings` table with per-key VineJS schema validation on write and read (D75).
- Owner store settings dashboard at `/admin/pengaturan/toko` with store identity (name, WhatsApp via
  `PhoneInput`, address, operating hours) and daily pickup slot capacity editor (1–20) (OWN-8, SLOT-2).
- Dynamic store information in public site footer and legal pages rendered from database settings via
  shared Inertia props.
- Owner navigation links for "Pengaturan Toko" and "Area Layanan" added to sidebar and mobile sheet menu.
- Activity logs recorded for all owner actions: service CRUD, area toggle, store settings update, and
  pickup slots update.

## [0.2.2] - 2026-11-16

### Changed

- Upgraded `eslint` from 10.14.0 to 10.15.0 to close the `minimatch` advisory path through ESLint.
- The test suite now runs on dedicated `PORT=3334` and `APP_URL=http://${HOST}:${PORT}` via `.env.test`
  (D71), so `npm test` works out of the box while the development server is running on port 3333.

## [0.2.1] - 2026-11-16

### Changed

- A successful password change now signs out every other device and ends their remembered
  sign-ins, like a password reset or a phone change; the form says so (ACC-5).
- The brand blue is slightly darker, so white text on a hovered primary button meets WCAG AA
  (4.7:1 instead of 4.1:1).

## [0.2.0] - 2026-11-16

### Added

- Accounts with a WhatsApp number and password for every role: customers sign in at `/masuk`,
  staff and the owner at `/staf/masuk`, each with "Ingat saya" (180 days) and sign-out, and each
  role lands on its own home (`/beranda`, `/staf`, `/admin`) (GUEST-11, STAFF-1, ACC-1, ACC-3).
- Access per role on every signed-in page; staff and owner sign-ins update the last-seen time and
  are written to the activity log (STAFF-1).
- Sign-up at `/daftar` with a WhatsApp code on `/verifikasi`; the account is created only after
  the code is confirmed, and the pending data stays on the server (GUEST-10, ACC-2).
- Forgot password (`/lupa-kata-sandi` → `/verifikasi` → `/kata-sandi-baru`) without revealing
  whether a number is registered; a reset signs out every other device (GUEST-12, ACC-5).
- WhatsApp codes: 6 digits, valid 5 minutes, locked after 5 wrong tries, resend after 60 seconds,
  at most 5 sends per number and 20 per IP per hour, stored only as a keyed hash (ACC-2).
- Bot check on sign-up, forgot password and code resend (Cloudflare Turnstile).
- WhatsApp messages written to the log without a Fonnte token, and only sent to allowed numbers
  outside production; phone numbers are masked in logs (MSG-4, ACC-1).
- Profiles: customers at `/profil` (change the name, change the number with a code sent to the new
  number), staff at `/staf/profil`, the owner at `/admin/profil` (CUST-12, CUST-13, OWN-13,
  STAFF-16).
- Account security on every profile: change the password with the current one, see the number of
  active devices, and "Keluar dari perangkat lain", which also ends their remembered sign-ins
  (ACC-4). A phone change signs out every other device too (ACC-5).
- Limits on failed attempts: sign-in 5 per number and 50 per IP per 15 minutes, password change
  5 per account per 15 minutes, each with a message saying how long to wait (ACC-3, ACC-4).
- `TRUSTED_PROXIES`: the client IP is read from `X-Forwarded-For` only when the request comes from
  a listed proxy (default: loopback).
- Demo accounts from the seeder: one owner, two staff and customers.

### Changed

- The email sign-up and sign-in of the starter are replaced by the accounts above.
- Navigation shows only pages that exist; "Profil" is now reachable for every role.
- A wrong number or password shows "Nomor atau kata sandi salah."

## [0.1.2] - 2026-11-15

### Fixed

- Recorded "Yang kami cuci" item photos in `docs/DEPENDENCIES.md` §4 and D39 as Unsplash stock photos under the Unsplash License with source pages noted as unrecorded; removed duplicate photo row in DEPENDENCIES and duplicate D43 row in ARCHITECTURE.
- Refined project documentation to ensure all descriptions refer directly to project specifications and current design.
- Clarified privacy wording on `/privasi` (GUEST-2) by listing Google Maps/Waze as external services receiving only destination coordinates, without customer PII.
- Preserved shadcn `Card` styling and semantic slots (`CardContent`, `CardFooter`) in `reviews_section.tsx`; used semantic `<figure>` and `<figcaption>` for `laundry_items.tsx`; locked convention against class-by-class styling cancellation in `docs/CONVENTIONS.md` §9.
- Cleaned reviews carousel: replaced arbitrary `basis-[84%]` with scale value `basis-5/6`, added braces to `if`, removed redundant `queueMicrotask`, and stripped what-comments.
- Upgraded ESLint rule `tailwind-canonical-classes` from `'warn'` to `'error'` in `eslint.config.js` to ensure zero warnings.
- Fixed `docs/SETUP.md` for clean environments (removed seed step, added `node ace generate:key`, `playwright install chromium`, and Protomaps build selection guidance); consolidated map commands in SETUP.md and linked from ARCHITECTURE §6.

## [0.1.1] - 2026-11-14

### Added

- `docs/SETUP.md` with reproducible zero-to-running bootstrap instructions and complete teardown/cleanup steps.
- Official shadcn/ui components: `Carousel` (backed by `embla-carousel-react`), `Card`, and `Badge`.
- Locked rule in `docs/CONVENTIONS.md` mandating the use of official shadcn/ui primitives over bespoke UI hooks.
- `eslint-plugin-tailwind-canonical-classes` linter rule to enforce canonical Tailwind CSS v4 class names across Inertia components.
- Mobile reviews carousel powered by shadcn `Carousel` with pagination indicators and touch-friendly controls.
- Item photos for the "Yang kami cuci" section (shoes, bag, helmet from Unsplash in WebP and JPEG, EXIF stripped).

### Changed

- Updated D39 in `docs/ARCHITECTURE.md` to document the use of Unsplash stock photos under the Unsplash License for "Yang kami cuci".
- Refactored `reviews_section.tsx`, `laundry_items.tsx`, and `hero.tsx` to compose official shadcn/ui primitives (`Carousel`, `Card`, `Badge`).
- Revised privacy policy on `/privasi` to reflect that external navigation links (Google Maps and Waze) open anonymous coordinates without transmitting customer PII.

## [0.1.0] - 2026-11-14

### Added

- Landing page: hero with a before/after photo comparison, the items we clean, how it works,
  customer reviews and frequently asked questions, with the photo credit in the footer (GUEST-1).
- Terms (`/syarat`) and privacy (`/privasi`) pages, including the outside services that receive
  data (GUEST-2).
- Titles, descriptions and Open Graph tags on public pages, a link preview image, `/sitemap.xml`
  and `/robots.txt` (GUEST-3). Public pages are server-rendered.
- The Umima look: Tailwind and shadcn (React Aria) with the brand colors, the Instrument Sans
  typeface, the logo and icons; page templates for the public, sign-in, customer, step-by-step,
  staff, owner and print areas; 404 and 500 pages; template previews outside production.
- Browser tests for outside requests, language, headings, focus, the light theme, horizontal
  scrolling at 360 px and accessibility (axe).
- Local routing and map data tools in `compose.yaml`, the OpenStreetMap import style and SQL, and
  the OSRM motorbike profile.

### Changed

- The whole interface is in Indonesian with one light theme.
- Development and tests use their own databases on a shared PostgreSQL 18 / PostGIS 3.6 server,
  and the test run migrates its own database.
- The sign-up form requires a name.
