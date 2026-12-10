# M10b evidence: Owner area — customers, reports, staff accounts

Date: 2026-12-10. Commit: `7246f31` (+ uncommitted Stop 1 changes listed in each log header).

---

## Stop 1 — Settings rest, staff accounts, staff history & menu sheet (`OWN-8`, `OWN-10`, `STAFF-16`, `D130`)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| `OWN-8` / `PAY-5`: Payment methods on/off & inactivity threshold (30/60/90/180) on `/admin/pengaturan/toko`, logged as `ActivityCategory.SETTING` | PASS | `EVIDENCE_MILESTONE=M10b node scripts/evidence_run.ts M10b stop1-tests-3 -- sh -c 'node ace test --files="staff_accounts,store_settings,staff_accounts_and_history,m10b_stop1_flow"'` | see below |
| `OWN-10` / `ACC-5`: Staff accounts on `/admin/pengaturan` (create, edit, reset password, change phone without OTP, deactivate with active-trip guard & all-user phone uniqueness, session clearing, `last_seen_at`, `ActivityCategory.ACCOUNT`) | PASS | same | see below |
| `STAFF-16` / `D130`: `/staf/riwayat` (last 7 Asia/Jakarta days from `order_events`) & docked `StaffMenuSheet` with map-app preference | PASS | same | see below |
| Full `lint`, `typecheck`, `test`, `knip` | PASS | `node scripts/evidence_run.ts M10b stop1-check-2 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for Stop 1 tests (`tmp/evidence/M10b/logs/stop1-tests-3.log`):

```text
  ✔ store info update rejects invalid inputs (235.12ms)
❯ Executed 1 seeders
  ✔ pickup days follow the opening hours: there is no separate setting (SLOT-1, D104) (229.33ms)
❯ Executed 1 seeders
  ✔ OWN-8 / PAY-5: owner updates payment methods and inactivity threshold, logged as SETTING; staff and customer refused (274.13ms)

browser / M10b Stop 1 Browser Flow (OWN-8, OWN-10, STAFF-16) (tests/browser/m10b_stop1_flow.spec.ts)
❯ Executed 1 seeders
10:39:10 AM [vite] (ssr) connected.
  ✔ owner manages store payment methods, inactivity threshold, and staff accounts on /admin/pengaturan* (10s)
❯ Executed 1 seeders
  ✔ staff opens phone menu sheet, switches map preference, and views /staf/riwayat (STAFF-16, D130) (3s)
❯ Reverted 19 migrations (91 ms)

 PASSED 

Tests  18 passed (18)
 Time  18s

exit 0
```

Excerpt for full check & knip (`tmp/evidence/M10b/logs/stop1-check-2.log`):

```text
> umimaclean@0.9.0 check
> node scripts/check.ts

ok   lint (43s)
ok   typecheck (15s)
ok   test (534s)

> umimaclean@0.9.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Run & view

- Clean start: `node ace migration:fresh --seed` then `npm run dev`.
- Seeded accounts: owner `081200000001`, staff `081200000002` / `081200000003` (password printed by seeder).
- Owner `/admin/pengaturan/toko`: toggle **QRIS** / **Tunai** switches and click **Simpan Metode Pembayaran**; pick **30 / 60 / 90 / 180 hari** and click **Simpan Ambang Hari**.
- Owner `/admin/pengaturan`: click **Tambah staf** to create a staff account, use the row `⋯` menu for **Ubah nama**, **Ubah nomor HP**, **Reset kata sandi** (displays temporary password once), or **Nonaktifkan** / **Aktifkan kembali**.
- Staff on 360 px (`/staf`): tap the bottom **Menu** bar to open `Menu Staf`, toggle **Google Maps / Waze**, and open **Riwayat** (`/staf/riwayat`).

### Screens

- `/admin/pengaturan/toko` at 360 px: Store profile, opening hours, temporary closure, payment methods (`QRIS`, `Tunai` switches), and inactivity threshold (`30/60/90/180 hari`, `90 hari` selected) stacked cleanly with flash toast (`tmp/evidence/M10b/screenshots/m10b-stop1-store-settings-360.png`).
- `/admin/pengaturan/toko` at 1440 px: `SettingsNav` (`Akun staf`, `Toko`, `Slot penjemputan`, `Area layanan`) on the left, store & opening hours cards in center column, closure, payment methods, and inactivity threshold cards in right column (`tmp/evidence/M10b/screenshots/m10b-stop1-store-settings-1440.png`).
- `/admin/pengaturan` at 360 px: `Akun Staf` mobile list with initials avatars, phone, role, `Aktif` badges, last sign-in timestamps, `Tambah staf` CTA, and `⋯` row action triggers (`tmp/evidence/M10b/screenshots/m10b-stop1-staff-accounts-360.png`).
- `/admin/pengaturan` at 1440 px: `Akun Staf` table with `Staf`, `Peran`, `Status`, `Terakhir masuk`, and action menu; `SettingsNav` on the left (`tmp/evidence/M10b/screenshots/m10b-stop1-staff-accounts-1440.png`).
- `/staf` at 360 px (menu sheet open): `Menu Staf` bottom sheet showing `Beranda` (highlighted), `Jemput`, `Proses`, `Antar`, `Walk-in`, `Riwayat`, `Profil`, `Aplikasi peta` (`Google Maps` / `Waze` with `Waze` active), and `Keluar` (`tmp/evidence/M10b/screenshots/m10b-stop1-staff-menu-sheet-360.png`).
- `/staf/riwayat` at 360 px: `Riwayat Kerja` showing `UMC-00003` (`Barang Kami Terima`, `Online`, note, timestamp), read-only notice, and docked bottom `Menu / Riwayat` bar (`tmp/evidence/M10b/screenshots/m10b-stop1-staff-history-360.png`).
- `/staf/riwayat` at 1440 px: `Riwayat Kerja` with full `StaffSidebar` on the left (`Riwayat` highlighted) and grouped day card (`tmp/evidence/M10b/screenshots/m10b-stop1-staff-history-1440.png`).

### How it works

1. **OWN-8 (`PUT /admin/pengaturan/pembayaran`, `PUT /admin/pengaturan/pelanggan-tidak-aktif`)**: `router` → `auth` + `admin` middleware → `StoreSettingsController` → `paymentMethodsValidator` / `inactiveCustomerDaysValidator` → `SettingService.updatePaymentMethodSettings` / `updateInactiveCustomerDays` → `Setting.updateOrCreate` + `ActivityLog.create(ActivityCategory.SETTING)` → redirect back with flash.
2. **OWN-10 (`/admin/pengaturan*`)**: `router` → `auth` + `admin` middleware → `StaffAccountsController` → `staff_account_validator` → `AccountService` (`listStaffAccounts`, `createStaffAccount`, `updateStaffAccount`, `resetStaffPassword`, `changeStaffPhone`, `toggleStaffActive`) → checks phone uniqueness across all `users` (including passwordless walk-in customers), checks active trips (`courier_en_route`/`in_delivery`) before deactivation, clears sessions & remember-me tokens via `signOutOtherDevices(user, { sessionId: '' })`, logs `ActivityCategory.ACCOUNT` (`isSensitive: true` for password reset and phone change) → `admin/settings/staff.tsx`.
3. **STAFF-16 (`/staf/riwayat` & `StaffMenuSheet`)**: `router` → `auth` + `staff` middleware → `StaffHistoryController.index` → `OrderService.listStaffHistory(actorId)` (queries `order_events` where `actor_id = actorId` in the last 7 `Asia/Jakarta` days) → `staff/history.tsx` inside `StaffLayout`, which renders `StaffSidebar` (`sm+`) or `StaffMenuSheet` (`< sm`) from `STAFF_NAVIGATION` and `inertia/lib/staff/map_app.ts`.

### Code tour

- `docs/PRD/staff.md`: owner-authorized PRD update for the staff menu sheet (`D130`).
- `app/validators/setting_validator.ts`: `paymentMethodsValidator` and `inactiveCustomerDaysValidator` (`30/60/90/180`).
- `app/services/setting_service.ts`: `updatePaymentMethodSettings` and `updateInactiveCustomerDays` with `ActivityCategory.SETTING` logs.
- `app/controllers/store_settings_controller.ts`: passes `paymentMethods` and `inactiveCustomerDays`, handles `updatePaymentMethods` and `updateInactiveCustomerDays`.
- `inertia/pages/admin/settings/store.tsx`: adds `Metode pembayaran` and `Ambang pelanggan tidak aktif` cards.
- `app/validators/staff_account_validator.ts`: VineJS validators for staff create, edit, phone change, and active toggle.
- `app/services/account_service.ts`: staff account CRUD, all-user phone uniqueness check, active-trip deactivation guard, `ACC-5` session clearing, and `ActivityCategory.ACCOUNT` logging.
- `app/controllers/staff_accounts_controller.ts`: `/admin/pengaturan*` controller.
- `inertia/components/organisms/settings/settings_nav.tsx`, `inertia/lib/navigation/owner_links.ts`: adds `Akun staf` as the first settings section and points `Pengaturan` to `admin.settings.index`.
- `inertia/pages/admin/settings/staff.tsx`: `/admin/pengaturan` staff accounts page and dialogs.
- `app/models/order_event.ts`, `app/services/order_service.ts`, `app/controllers/staff_history_controller.ts`, `inertia/pages/staff/history.tsx`: `/staf/riwayat` 7-day staff work history.
- `inertia/lib/staff/map_app.ts`, `inertia/pages/staff/trips/active.tsx`: shared `usePreferredNavApp` hook (`localStorage` + sync event).
- `inertia/lib/navigation/staff_links.ts`, `inertia/components/organisms/staff_navigation.tsx`, `inertia/components/templates/staff_layout.tsx`: shared 7-item `STAFF_NAVIGATION` and `StaffMenuSheet` bottom sheet on phones.
- `start/routes.ts` (+ `.adonisjs/` via `node ace codegen`): Stop 1 routes.
- `tests/unit/staff_accounts.spec.ts`, `tests/functional/store_settings.spec.ts`, `tests/functional/staff_accounts_and_history.spec.ts`, `tests/browser/m10b_stop1_flow.spec.ts`: Stop 1 unit, functional, and browser tests.

### Decisions & deviations

- **D130** (`docs/ARCHITECTURE.md` §7): Staff phone navigation uses a docked bottom menu sheet (`StaffMenuSheet`) instead of a bottom tab bar (`STAFF-16`, supersedes `D66` interim `Profil` tab), and there is no `/staf/lainnya` route.

### Known limitations / deferred

- Stop 2 (`OWN-6`, `OWN-14`, `MSG-1.6`) and Stop 3 (`OWN-11`, `OWN-12`, `0.10.0` bump) follow in this milestone.

---

## Stop 2 — Customers, moved password reset, and come-back reminder (`OWN-6`, `OWN-14`, `MSG-1.6`, `D118 (3)`, `D131`)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| `OWN-6`: `/admin/pelanggan` with paid orders, total spent, money held, first & last paid order, primary area, segments (`Baru` / `Aktif` / `Tidak aktif`) matching `getSummary`, masked phones, walk-in `Belum daftar` badge, server-side search/filter/pagination | PASS | `EVIDENCE_MILESTONE=M10b node scripts/evidence_run.ts M10b stop2-tests-3 -- sh -c 'node ace test --files="owner_customers_and_reminders,owner_customers,m10b_stop2_flow"'` | see below |
| `D118 (3)`: Customer password reset card moved from `/admin` to `/admin/pelanggan` | PASS | same | see below |
| `OWN-14` / `MSG-1.6`: `comeBackReminderText`, preview, serialized 5–15 s background sender (`WHATSAPP_ENABLED=true`) and `<a href={wa.me}>` + `keepalive` POST (`WHATSAPP_ENABLED=false`), `users.last_reminded_at`, `ActivityCategory.ACCOUNT` logs | PASS | same | see below |
| Full `lint`, `typecheck`, `test`, `knip` | PASS | `node scripts/evidence_run.ts M10b stop2-check-5 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for Stop 2 tests (`tmp/evidence/M10b/logs/stop2-tests-3.log`):

```text
  ✔ OWN-6: guest redirected and customer/staff refused on /admin/pelanggan routes (344.67ms)
❯ Executed 1 seeders
  ✔ OWN-6: /admin/pelanggan renders masked phones, walk-in badge, and filters (273.51ms)
❯ Executed 1 seeders
  ✔ OWN-14: preview, background send, and manual reminder recording work and log activity (285.75ms)
❯ Executed 1 seeders
  ✔ D118 (3): customer password reset redirects to /admin/pelanggan (270.75ms)

browser / M10b Stop 2 Browser Flow (OWN-6, OWN-14, D118) (tests/browser/m10b_stop2_flow.spec.ts)
❯ Executed 1 seeders
10:59:01 AM [vite] (ssr) connected.
  ✔ owner views /admin/pelanggan, previews come-back reminder, and sees moved password reset card (6s)
❯ Reverted 19 migrations (94 ms)

 PASSED 

Tests  7 passed (7)
 Time  8s

exit 0
```

Excerpt for full check & knip (`tmp/evidence/M10b/logs/stop2-check-5.log`):

```text
> umimaclean@0.9.0 check
> node scripts/check.ts

ok   lint (45s)
ok   typecheck (16s)
ok   test (539s)

> umimaclean@0.9.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Run & view

- Clean start: `node ace migration:fresh --seed` then `npm run dev`.
- Owner `/admin/pelanggan`: filter by segment (`Semua`, `Tidak aktif`, `Aktif`, `Baru 30 hr`, `Belum lunas`), switch inactivity threshold (`30/60/90/180 hr`), search by name or phone, select customers and click **Ingatkan (N)** to preview and send `MSG-1.6`.
- Customer password reset card (`Reset Kata Sandi Pelanggan`) now lives at the bottom of `/admin/pelanggan`.

### Screens

- `/admin/pelanggan` at 360 px: Search bar, threshold toggle (`30/60/90/180 hr`), segment filter chips with counts, customer cards with `Belum daftar` badge on walk-in, masked phones, primary area, paid-order totals, and moved `Reset Kata Sandi Pelanggan` card (`tmp/evidence/M10b/screenshots/m10b-stop2-customers-360.png`).
- `/admin/pelanggan` at 1440 px: Full `OwnerSidebar` (`Pelanggan` active), filter card, customer table (`Pelanggan`, `Area`, `Pesanan lunas`, `Total belanja`, `Uang tertahan`, `Pertama / Terakhir`, `Segmen`, `Terakhir diingatkan`), and `Reset Kata Sandi Pelanggan` card (`tmp/evidence/M10b/screenshots/m10b-stop2-customers-1440.png`).
- `/admin/pelanggan` reminder preview at 1440 px: `Pratinjau Pengingat Kembali` dialog showing masked phone, `comeBackReminderText` preview, and `Kirim Pengingat` CTA (`tmp/evidence/M10b/screenshots/m10b-stop2-reminder-preview-1440.png`).

### How it works

1. **OWN-6 (`GET /admin/pelanggan`)**: `router` → `auth` + `admin` middleware → `CustomersController.index` → `OwnerReportService.listCustomers` (CTE aggregating `paid` orders, `total_spent`, `refund_due` + `amount_mismatch` as `money_held`, `first_paid_at`, `last_paid_at`, primary address `kecamatan`, and mutually exclusive segments matching `getSummary`) → `admin/customers.tsx`.
2. **OWN-14 / MSG-1.6 (`POST /admin/pelanggan/ingatkan/pratinjau`, `POST /admin/pelanggan/ingatkan`, `POST /admin/pelanggan/:id/ingatkan-manual`)**: `CustomersController` → `ReminderService` (`previewComeBackReminders` builds `comeBackReminderText` + `whatsappMessageUrl`; `enqueueComeBackReminders` runs one serialized in-process batch queue with 5–15 s random spacing and updates `users.last_reminded_at` + `ActivityLog` on `result.sent`, logging failures per `MSG-3`; `recordManualComeBackReminder` records manual `wa.me` clicks when `WHATSAPP_ENABLED=false`).
3. **D118 (3) (`POST /admin/pelanggan/reset-kata-sandi`)**: `AdminCustomerPasswordController.store` now redirects to `admin.customers.index` where the card moved from `admin/dashboard.tsx`.

### Code tour

- `database/migrations/1761885935168_create_users_table.ts`, `database/schema.ts`: folded `last_reminded_at` into `users`.
- `app/helpers/order_messages.ts`, `app/services/whatsapp_service.ts`: added `comeBackReminderText` (`MSG-1.6`) and `'come_back_reminder'` `MessageKind`.
- `app/services/owner_report_service.ts`: added `listCustomers` (`OWN-6`) with segments matching `getSummary`.
- `app/services/reminder_service.ts`, `app/validators/customer_reminder_validator.ts`, `app/controllers/customers_controller.ts`: customer list, preview, serialized 5–15 s background sender, and manual `wa.me` recording (`OWN-14`).
- `app/controllers/admin_customer_password_controller.ts`, `inertia/pages/admin/dashboard.tsx`: moved password reset card and redirect to `/admin/pelanggan` (`D118 (3)`).
- `inertia/lib/navigation/owner_links.ts`, `inertia/pages/admin/customers.tsx`: added `Pelanggan` sidebar link and `/admin/pelanggan` UI.
- `start/routes.ts` (+ `.adonisjs/` via `node ace codegen`): Stop 2 routes.
- `tests/unit/owner_customers_and_reminders.spec.ts`, `tests/functional/owner_customers.spec.ts`, `tests/browser/m10b_stop2_flow.spec.ts`, `tests/browser/owner_stop1_flow.spec.ts`, `tests/browser/thesis_toggles_flow.spec.ts`, `tests/functional/thesis_toggles.spec.ts`: Stop 2 tests and moved-card updates.

### Decisions & deviations

- **D131** (`docs/ARCHITECTURE.md` §7): Customer list segments (`Baru` / `Aktif` / `Tidak aktif` / no segment), `users.last_reminded_at`, serialized 5–15 s in-process background sender (with process-restart trade-off), and `wa.me` + `keepalive` POST when `WHATSAPP_ENABLED=false`.

---

## Stop 2b — Walk-in accounts: `password NOT NULL`, activation via `is_active` (`GUEST-7`, `GUEST-10`, `GUEST-12`, `GUEST-13`, `CUST-13`, `STAFF-12`, `ACC-3`, `D132`)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| `D132`: `users.password` `NOT NULL`, walk-in created with `is_active = false` + random unshared password, `User.isRegistered()` & `User.isPhoneTaken()` updated, `SIGN_IN_FAILED_MESSAGE` on inactive customer sign-in, no customer query drops `is_active = false`, full `lint`, `typecheck`, `test`, `knip` | PASS | `node scripts/evidence_run.ts M10b stop2b-check-5 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for Stop 2b (`tmp/evidence/M10b/logs/stop2b-check-5.log`):

```text
> umimaclean@0.9.0 check
> node scripts/check.ts

ok   lint (44s)
ok   typecheck (15s)
ok   test (540s)

> umimaclean@0.9.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### How it works

1. `create_users_table` keeps `password` `NOT NULL`. `AccountService.getOrCreateWalkInCustomer` creates walk-in accounts with `role = 'customer'`, `is_active = false`, and `randomBytes(32).toString('base64url')` (scrypt-hashed, never logged or shown).
2. `User.isRegistered()` returns `this.role === Role.CUSTOMER ? this.isActive : true`. `User.isPhoneTaken()` treats `role = 'customer' AND is_active = false` as unregistered so registration (`GUEST-13`) activates and completes the account (`is_active = true`, same `id`) and phone change (`CUST-13`) merges its orders/addresses.
3. `#checkSignInPassword` refuses `!existing.isRegistered()` with `SIGN_IN_FAILED_MESSAGE` and counts toward the throttle, keeping `INACTIVE_ACCOUNT_MESSAGE` strictly for deactivated staff (`role !== 'customer'`).
4. `user_seeder.ts` seeds `Eko Wahyudi` as a deactivated staff member (`Role.STAFF`, `isActive: false`) and `Tamu Walk-in` as an inactive walk-in customer (`Role.CUSTOMER`, `isActive: false`). Also fixed `bg-muted/40` contrast on deactivated staff rows in `inertia/pages/admin/settings/staff.tsx`.

### Code tour

- `docs/PRD/{guest,customer,staff,shared}.md`: owner-authorized PRD edits for walk-in activation (`D132`).
- `database/migrations/1761885935168_create_users_table.ts`, `database/schema.ts`, `database/seeders/user_seeder.ts`: `password` `NOT NULL`, deactivated staff + inactive walk-in seed accounts.
- `app/models/user.ts`, `app/services/{account_service,otp_service,owner_report_service}.ts`: `isRegistered()`, `isPhoneTaken()`, `getOrCreateWalkInCustomer`, `createCustomer`, `changePhone`, `RESET_PASSWORD` query, and `listCustomers` `isRegistered` projection.
- `inertia/pages/admin/settings/staff.tsx`: removed `bg-muted/40` on inactive rows for WCAG AA contrast.
- `tests/{unit,functional,browser}/*`: updated walk-in fixtures and inactive-customer sign-in assertion (`477` tests pass).

---

## Stop 3 — Reports, operating costs, Excel exports, and `0.10.0` release (`OWN-11`, `OWN-12`, `D133`)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| `OWN-11`: `/admin/laporan` with period picker (`Asia/Jakarta`), daily revenue bars, top services, payment mix (`QRIS` vs `Tunai`), money received, `operating_costs` CRUD (`ActivityCategory.COST`, delete sensitive), profit = `D126` revenue − operating costs, matching `/admin` today revenue | PASS | `EVIDENCE_MILESTONE=M10b node scripts/evidence_run.ts M10b stop3-tests-2 -- sh -c 'node ace test --files="owner_reports_and_exports,m10b_stop3_flow"'` | see below |
| `OWN-12`: Excel export (`.xlsx` via `write-excel-file` `4.1.10`) for orders, customers, reports, and activity logs with phones masked via `maskPhone` | PASS | same | see below |
| Seed data (`OperatingCostSeeder`, reminded customer, deactivated staff) & full `lint`, `typecheck`, `test`, `knip` | PASS | `node scripts/evidence_run.ts M10b stop3-check-2 -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for Stop 3 tests (`tmp/evidence/M10b/logs/stop3-tests-2.log`):

```text
functional / Owner Reports & Excel Exports Functional (OWN-11, OWN-12) (tests/functional/owner_reports_and_exports.spec.ts)
❯ Executed 1 seeders
  ✔ OWN-11 / OWN-12: guest redirected and customer/staff refused on /admin/laporan and /admin/ekspor/* (468.57ms)
❯ Executed 1 seeders
  ✔ OWN-11: owner views /admin/laporan and creates, updates, and deletes operating costs (314.08ms)
❯ Executed 1 seeders
  ✔ OWN-12: owner downloads valid xlsx files for all four owner tables (309.91ms)

browser / M10b Stop 3 Browser Flow (OWN-11, OWN-12) (tests/browser/m10b_stop3_flow.spec.ts)
❯ Executed 1 seeders
1:18:12 PM [vite] (ssr) connected.
  ✔ owner views /admin/laporan, adds an operating cost, and sees Ekspor Excel link (6s)
❯ Reverted 20 migrations (96 ms)

 PASSED 

Tests  7 passed (7)
 Time  9s

exit 0
```

Excerpt for full check & knip (`tmp/evidence/M10b/logs/stop3-check-2.log`):

```text
> umimaclean@0.10.0 check
> node scripts/check.ts

ok   lint (44s)
ok   typecheck (15s)
ok   test (547s)

> umimaclean@0.10.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Run & view

- Clean start: `node ace migration:fresh --seed` then `npm run dev`.
- Owner `/admin/laporan`: adjust period dates or quick presets (`Hari ini`, `7 hari terakhir`, `30 hari terakhir`), inspect daily revenue bars, payment mix, top services, add/edit/delete operating costs, or click **Ekspor Excel**.
- Owner `/admin/pesanan`, `/admin/pelanggan`, `/admin/aktivitas`: click **Ekspor Excel** in the header to download `.xlsx` respecting the active filters (phones masked).

### Screens

- `/admin/laporan` at 360 px: Period picker, 4 `StatCard`s (`Pendapatan`, `Uang diterima`, `Biaya operasional`, `Laba bersih`), daily revenue bars, payment mix (`QRIS` vs `Tunai`), top services, and operating costs list with `Tambah biaya` and `Ekspor Excel` (`tmp/evidence/M10b/screenshots/m10b-stop3-reports-360.png`).
- `/admin/laporan` at 1440 px: `OwnerSidebar` (`Laporan` active), period picker, 4-column summary cards, 2-column daily revenue & payment mix, top services, and operating costs CRUD (`tmp/evidence/M10b/screenshots/m10b-stop3-reports-1440.png`).

### How it works

1. **OWN-11 (`/admin/laporan*`)**: `ReportsController` → `OwnerReportService.getReport` (queries `paid` payments in `Asia/Jakarta` range matching `getSummary`, `bill_lines` on active bills, `operating_costs`) and `createOperatingCost` / `updateOperatingCost` / `deleteOperatingCost` (`ActivityCategory.COST`, delete marked `isSensitive: true`) → `admin/reports.tsx`.
2. **OWN-12 (`/admin/ekspor/*`)**: `ExportsController` → `ExportService` (`writeXlsxFile` from `write-excel-file/node` `4.1.10`) → streams `.xlsx` `Buffer` with `maskPhone` applied to all phone columns.

### Code tour

- `app/enums/cost_category_enum.ts`, `database/migrations/1795600000008_create_operating_costs_table.ts`, `database/schema_rules.ts`, `database/schema.ts`, `app/models/operating_cost.ts`: `operating_costs` table & `CostCategory` enum.
- `app/validators/operating_cost_validator.ts`, `app/services/owner_report_service.ts`, `app/controllers/reports_controller.ts`, `inertia/pages/admin/reports.tsx`, `inertia/lib/navigation/owner_links.ts`: `/admin/laporan` and operating costs CRUD.
- `app/services/export_service.ts`, `app/controllers/exports_controller.ts`, `inertia/pages/admin/{orders/index,customers,activity}.tsx`: `write-excel-file` `.xlsx` exports with masked phones.
- `database/seeders/operating_cost_seeder.ts`, `database/seeders/main/index_seeder.ts`: seeded operating costs and reminded customer.
- `start/routes.ts` (+ `.adonisjs/`), `tests/{unit,functional}/owner_reports_and_exports.spec.ts`, `tests/browser/m10b_stop3_flow.spec.ts`: Stop 3 routes and tests.
- `docs/DEPENDENCIES.md`, `docs/ARCHITECTURE.md`, `docs/PLAN.md`, `package.json`, `package-lock.json`, `CHANGELOG.md`: `D133` and `0.10.0` release.

### Decisions & deviations

- **D133** (`docs/ARCHITECTURE.md` §7): Financial reports & `operating_costs` (`OWN-11`) matching `D126` revenue, Tailwind bars (no chart library), and `write-excel-file` (`4.1.10`) `.xlsx` exports with masked phones (`OWN-12`).
