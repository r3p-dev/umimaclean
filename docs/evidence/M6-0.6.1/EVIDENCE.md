# M6-0.6.1 evidence: Dependency refresh, AdonisJS opt-ins, and deployment toggles

Date: 2026-12-01. Base commit: `b513fd3` (+ 0.6.1 changes).

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Part 1: dependency refresh (`@adonisjs/cors >= 3.0.1`, `@adonisjs/http-server >= 9.3.2`, `@adonisjs/assembler >= 8.6.2`) + `json.maxDepth` & `static` `prefixes` | PASS | `node scripts/evidence_run.ts M6-0.6.1 check-v4 -- npm run check` | see below |
| Part 2: `WHATSAPP_ENABLED` & `TURNSTILE_ENABLED` toggles, owner customer reset (`/admin`), staff `wa.me` `MSG-*` buttons, both flag states tested | PASS | `node scripts/evidence_run.ts M6-0.6.1 check-v4 -- npm run check` | see below |
| Unused exports / dead code (`npm run knip`) | PASS | `node scripts/evidence_run.ts M6-0.6.1 knip -- npm run knip` | see below |

Excerpt for `knip` (`tmp/evidence/M6-0.6.1/logs/knip.log`):

```text
> umimaclean@0.6.1 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

Excerpt for `npm run check` (`tmp/evidence/M6-0.6.1/logs/check-v4.log`):

```text
> umimaclean@0.6.1 check
> node scripts/check.ts

ok   lint (39s)
ok   typecheck (13s)
ok   test (466s)

exit 0
```

## Run & view

1. Copy `.env.example` to `.env` and set `WHATSAPP_ENABLED=false` and `TURNSTILE_ENABLED=false` for thesis/zero-cost deployment (or leave `true` for full OTP + Turnstile).
2. `npm ci && node ace migration:run && node ace db:seed && npm run dev`
3. Visit `/daftar` (direct registration without OTP/Turnstile), `/lupa-kata-sandi` (`Hubungi admin` `wa.me` button), `/privasi` (Fonnte & Turnstile hidden), `/admin` (owner customer password reset card), `/staf/jemput` (`Kirim via WhatsApp` `MSG-1.1`), and `/staf/jemput/tugas` (`WhatsApp` `MSG-1.2`).

## Screens

- `/daftar` at 360 px (`WHATSAPP_ENABLED=false`, `TURNSTILE_ENABLED=false`): registration form without Turnstile widget or OTP copy (`tmp/evidence/0.6.1/screenshots/register-no-whatsapp-360.png`)
- `/daftar` at 1440 px (`WHATSAPP_ENABLED=false`, `TURNSTILE_ENABLED=false`): desktop two-column registration form without Turnstile widget (`tmp/evidence/0.6.1/screenshots/register-no-whatsapp-1440.png`)
- `/lupa-kata-sandi` at 360 px (`WHATSAPP_ENABLED=false`): single `"Hubungi admin"` `wa.me` button with prefilled request (`tmp/evidence/0.6.1/screenshots/forgot-password-no-whatsapp-360.png`)
- `/lupa-kata-sandi` at 1440 px (`WHATSAPP_ENABLED=false`): desktop forgot-password view with `"Hubungi admin"` `wa.me` button (`tmp/evidence/0.6.1/screenshots/forgot-password-no-whatsapp-1440.png`)
- `/admin` at 360 px: owner dashboard showing `"Reset Kata Sandi Pelanggan"` card with generated one-time temporary password and copy button (`tmp/evidence/0.6.1/screenshots/admin-dashboard-reset-360.png`)
- `/admin` at 1440 px: desktop owner dashboard showing generated temporary password notice and copy button (`tmp/evidence/0.6.1/screenshots/admin-dashboard-reset-1440.png`)
- `/staf/jemput` at 360 px (`WHATSAPP_ENABLED=false`): pickup queue card with `"Kirim via WhatsApp"` (`MSG-1.1`) next to `"Mulai"` (`tmp/evidence/0.6.1/screenshots/staff-pickup-queue-wa-360.png`)
- `/staf/jemput` at 1440 px (`WHATSAPP_ENABLED=false`): desktop pickup queue card with `"Kirim via WhatsApp"` (`MSG-1.1`) (`tmp/evidence/0.6.1/screenshots/staff-pickup-queue-wa-1440.png`)
- `/staf/jemput/tugas` at 360 px (`WHATSAPP_ENABLED=false`): active pickup trip with `"WhatsApp"` button prefilled with `MSG-1.2` text (`tmp/evidence/0.6.1/screenshots/staff-pickup-active-wa-360.png`)
- `/staf/jemput/tugas` at 1440 px (`WHATSAPP_ENABLED=false`): desktop active pickup trip with `"WhatsApp"` button prefilled with `MSG-1.2` text (`tmp/evidence/0.6.1/screenshots/staff-pickup-active-wa-1440.png`)

## How it works

- **Part 1 (AdonisJS opt-ins)**: `config/bodyparser.ts` caps `json.maxDepth` at `32`; `config/static.ts` limits filesystem lookups to `['/assets', '/icons', '/images', '/tiles', '/site.webmanifest']`; `config/app.ts` keeps `router.matcher: 'tree'`.
- **Direct registration / phone change (`WHATSAPP_ENABLED=false`)**: `RegistrationController.store` hashes the password and calls `AccountService.createCustomer` directly, logs the user in, and redirects to `/beranda`; `PhoneChangeController.store` verifies `currentPassword`, updates `user.phone` in a transaction via `AccountService.changePhone`, and calls `AccountService.signOutOtherDevices`.
- **Forgot password & OTP guard (`WHATSAPP_ENABLED=false`)**: `InertiaMiddleware` shares `whatsappEnabled`, `turnstileEnabled`, and `adminWhatsapp` (`ADMIN_PHONE` normalized, falling back to `store.whatsapp`). `ForgotPassword` renders a single `"Hubungi admin"` `wa.me` link; `PasswordResetController` (`store`/`edit`/`update`) and `OtpController` (`show`/`verify`/`resend`) redirect to `/lupa-kata-sandi` with a flash error.
- **Owner password reset (`/admin`)**: `POST /admin/pelanggan/reset-kata-sandi` → `AdminCustomerPasswordController.store` → `adminResetCustomerPasswordValidator` → `AccountService.adminResetCustomerPassword` (10-char password, `ActivityLog` sensitive entry, clears all sessions & remember-me tokens) → flashes `customerPasswordReset` once to `AdminDashboard`.
- **Staff `wa.me` `MSG-*` buttons (`WHATSAPP_ENABLED=false`)**: `whatsappMessageUrl(phone, text)` in `app/helpers/order_messages.ts` builds normalized `wa.me` links; `TripsController` attaches `whatsappUrl` for `MSG-1.1` on `/staf/jemput` and `MSG-1.2` on `/staf/jemput/tugas`.

## Code tour

- `config/bodyparser.ts`, `config/static.ts`: AdonisJS performance opt-ins (`json.maxDepth: 32`, static `prefixes`).
- `start/env.ts`, `.env.example`, `app/middleware/inertia_middleware.ts`: `WHATSAPP_ENABLED` validation, documentation, and Inertia shared props/flash.
- `app/services/whatsapp_service.ts`, `app/services/account_service.ts`: early return when disabled; `adminResetCustomerPassword` & `changePhone` error field.
- `app/controllers/{registration,password_reset,otp,phone_change,admin_customer_password,trips}_controller.ts`, `app/validators/admin_password_reset_validator.ts`, `start/routes.ts`: flag-aware flows, owner reset route, and staff `wa.me` URLs.
- `app/helpers/order_messages.ts`: reusable `whatsappMessageUrl` helper.
- `inertia/pages/{auth/register,auth/forgot_password,legal/privacy,admin/dashboard,staff/trips/queue,staff/trips/active}.tsx`, `inertia/components/organisms/profile_forms.tsx`: UI updates for toggles, owner reset, and staff `wa.me` buttons.
- `tests/helpers/fake_{turnstile_gateway,whatsapp_service}.ts`, `tests/unit/*`, `tests/functional/thesis_toggles.spec.ts`, `tests/browser/thesis_toggles_flow.spec.ts`: test coverage for both flag states.

## Decisions & deviations

- Recorded in `docs/ARCHITECTURE.md` §7 as **D118**.

## Known limitations / deferred

- Owner customer password reset lives on `/admin` until `/admin/pelanggan` is built in M10b.
- `MSG-1.3`..`MSG-1.6` will reuse `whatsappMessageUrl` when implemented in M7–M10b.
