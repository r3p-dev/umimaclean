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
