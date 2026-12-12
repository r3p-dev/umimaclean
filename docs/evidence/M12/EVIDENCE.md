# M12 evidence: Hardening and release

Date: 2026-12-12. Commit: `d5e2580` (+ uncommitted changes listed in each log header).

## Stop 1 — Self-review, fixes, dependencies

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Written self-review of ARCHITECTURE §1.2 rules 1–8 and NFR-1…NFR-7, each finding fixed or accepted | PASS | tables below; tests in `stop1-rules` | see below |
| Rate limits of ACC-2, ACC-3, ACC-4, GUEST-5, PAY-1, area check and place search each have a test; per-IP limits see the forwarded client IP | PASS | `node scripts/evidence_run.ts M12 stop1-rules -- node ace test --reporters=spec --files …` | see below |
| NFR-4: Fonnte, Belibayar, OSRM (and Turnstile) unreachable degrade one feature with an Indonesian message; other pages work | PASS | `node scripts/evidence_run.ts M12 stop1-nfr4-nfr6 -- node ace test --reporters=spec --files …` | see below |
| NFR-6: no English reaches the user (validation, framework refusals, flash, 404/500, screen-reader text) | PASS | same run | see below |
| Deterministic tests: fixed moving clock, full suite run twice | PASS | `stop1-check-run1` (`npm run check && npm run knip`), `stop1-suite-run2` (`node ace test`) | see below |
| `npm audit` / `npm outdated` reviewed, every finding explained | PASS | `node scripts/evidence_run.ts M12 stop1-audit -- sh -c 'npm audit; npm outdated; true'` | see below; verdicts in `docs/DEPENDENCIES.md` §4a |
| Container images re-checked (PostGIS, OSRM, go-pmtiles, Node) | decision recorded | `skopeo inspect` / `skopeo list-tags` (not through the runner: network lookups, no project command) | `docs/DEPENDENCIES.md` §4a; PostGIS 3.7 bump asked in the report |
| D136–D139 | decision recorded | — | `docs/ARCHITECTURE.md` §7 |

Excerpt for the rate limits and trusted proxies (`tmp/evidence/M12/logs/stop1-rules.log`, spec reporter, `Tests  97 passed (97)`, exit 0):

```text
  ✔ rate limits 5 wrong tries per 15 minutes per IP and per order (GUEST-5) (245.27ms)
  ✔ one order is blocked after 20 wrong tries in 24 hours, even across 15-minute windows (GUEST-5) (255.42ms)
  ✔ resend cooldown prevents requesting code within 60 seconds (6.44ms)
  ✔ send limits: max 20 sends per IP per hour (ACC-2) (105.25ms)
  ✔ startQrisPayment reuses live QR, rate limits at 5 per 15 minutes, and respects PAY-5 (63.2ms)
  ✔ the thesis production settings pass; development is never checked (0.32ms)
  ✔ a switched-on feature without its keys is refused (0.19ms)
  ✔ X-Forwarded-For is honoured from a trusted proxy (loopback by default) (4.26ms)
  ✔ a client cannot spoof its IP by sending its own X-Forwarded-For (0.98ms)
  ✔ after 5 wrong current passwords the change is blocked with the wait time (ACC-4) (100.12ms)
  ✔ the 61st check within a minute from one IP is refused with the wait time (D80) (1s)
  ✔ behind a trusted proxy the limit counts the forwarded client IP (rule 1, D80) (1s)
  ✔ POST /verifikasi locks OTP after 5 wrong attempts (ACC-2) (20.52ms)
  ✔ the 31st search in a minute is refused with the wait time (D80) (320.2ms)
  ✔ after 5 wrong passwords a number is blocked, even with the right one (117.97ms)
  ✔ after 50 wrong passwords from one client IP, that IP is blocked; others are not (335.6ms)
```

The "max 5 sends per number per hour (ACC-2)" test is in the same file and run.

Excerpt for NFR-4 and NFR-6 (`tmp/evidence/M12/logs/stop1-nfr4-nfr6.log`, spec reporter, `Tests  25 passed (25)`, exit 0):

```text
  ✔ sends only the token and the client IP, and refuses what Turnstile refuses (shared.md §11) (3.11ms)
  ✔ Turnstile unreachable refuses the form with an Indonesian message (NFR-4) (1.02ms)
  ✔ no rule in use falls back to the English default (0.64ms)
  ✔ Fonnte gets only the number and the text; Fonnte unreachable never throws (shared.md §11, NFR-4) (0.67ms)
  ✔ a form sent without a valid CSRF token goes back with an Indonesian toast (58.63ms)
  ✔ NFR-4: Belibayar unreachable gives an Indonesian message on the button page; other pages work (2s)
  ✔ the queue order and the route answer null, so callers fall back to estimates (10.21ms)
  ✔ serves proof photo only to owning customer, staff, and owner (429.27ms)
  ✔ the server and the page both start at the fixed test time and keep running (585.18ms)
```

Excerpt for the two full runs (`tmp/evidence/M12/logs/stop1-check-run1.log`, then `stop1-suite-run2.log`):

```text
ok   lint (46s)
ok   typecheck (16s)
ok   test (565s)

> umimaclean@0.11.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

```text
 PASSED 
Tests  505 passed (505)
 Time  9m
exit 0
```

Excerpt for `npm audit` (`tmp/evidence/M12/logs/stop1-audit.log`):

```text
minimatch  7.0.0 - 11.0.7
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
minimatch: minimatch.escape() output matches more or less than the literal input - https://github.com/advisories/GHSA-c859-jr93-m5j4
fix available via `npm audit fix --force`
Will install write-excel-file@4.1.1, which is a breaking change
node_modules/archiver-node/node_modules/minimatch
node_modules/readdir-glob/node_modules/minimatch
  archiver-node  <=8.0.9
  Depends on vulnerable versions of minimatch
  Depends on vulnerable versions of readdir-glob
  node_modules/archiver-node
    write-excel-file  3.0.0 - 4.0.7 || >=4.1.2
    Depends on vulnerable versions of archiver-node
    node_modules/write-excel-file
  readdir-glob  2.0.0 - 3.0.0
  Depends on vulnerable versions of minimatch
  node_modules/readdir-glob

4 moderate severity vulnerabilities
```

Both full runs pass on the same tree (run 1 inside `npm run check`, which prints only `ok test`; run 2 counts 505 tests). Both ran on a Saturday afternoon in Jakarta; under the test clock every test sees Wednesday 10:00, so the result no longer depends on the real weekday or hour.

### Self-review: ARCHITECTURE §1.2

| Rule | What was checked | Finding | Result |
| --- | --- | --- | --- |
| 1. Session cookies, CSRF, Shield headers, trusted proxies | `config/session.ts` (`httpOnly`, `secure: app.inProduction`, `sameSite: 'lax'`, 2 h), `config/app.ts` (same flags on every cookie; `trustProxy` compiled from `TRUSTED_PROXIES`, default `loopback`), `config/auth.ts` (remember-me 180 days), `config/shield.ts` (CSRF on POST/PUT/PATCH/DELETE except `/webhooks/payment`; `X-Frame-Options: DENY`; HSTS 180 days; `nosniff`). Tests: `tests/unit/trusted_proxy.spec.ts`, `tests/functional/area_check.spec.ts` "behind a trusted proxy the limit counts the forwarded client IP" | (a) No test proved a spoofed `X-Forwarded-For` is ignored, nor that the per-IP limiter itself counts the forwarded client. (b) CSP is off (`csp.enabled: false`). (c) Behind cloudflared on the same host, the address the app sees depends on how the container port is published; `TRUSTED_PROXIES` must name it | (a) **fixed**: two tests added (spoofed header keeps the real client; 61st check from `198.51.100.7` refused while `198.51.100.8` still passes, both through loopback). (b) **open question** to the owner (see report): enabling a CSP needs nonces for Vite/Inertia, `blob:` workers for MapLibre and `challenges.cloudflare.com` for Turnstile, and the browser journeys of stop 2 to prove nothing breaks. (c) **stop 3**: the Quadlet unit and `docs/SETUP.md` set `TRUSTED_PROXIES` for the published port, checked with a request log |
| 2. Bouncer on every route; each role refused where it does not belong | `stop1-routes.log` (147 routes) against `start/routes.ts`: every route under `/staf`, `/admin`, `/beranda`, `/pesan*`, `/profil*` has the `staff`, `admin` or `customer` middleware (Bouncer abilities `accessStaff`, `accessAdmin`, `accessCustomer`); `auth` only: `/keluar`, `/akun/kata-sandi`, `/area/cek-titik`, `/tempat`, `/foto-bukti/:id` (+ `OrderPolicy.view`); no middleware by design: public pages (`/`, `/syarat`, `/privasi`, `/robots.txt`, `/sitemap.xml`, `/area/cek`), guest-only auth pages (`guest`), `/verifikasi*` (bound to the session's pending flow), `/pesanan/:id`, `/bayar`, `/struk` (`OrderPolicy.view` or the session's 4-digit unlock, `isOrderUnlocked`), `/webhooks/payment` (signature), `/__transmit/*` (channel authorization in `start/transmit.ts`, `tests/functional/live_updates_auth.spec.ts`); `/_preview/*` exist only outside production | Bouncer's own refusal text is English ("Access denied"); `staff`/`admin` middleware already answer "Akses ditolak." | **fixed** (D138): a refused GET page renders `errors/not_found` with 403, a refused action says "Anda tidak punya akses untuk tindakan ini."; `tests/functional/proof_photos.spec.ts` asserts no "Access denied" |
| 3. Rate limits exactly as the PRD | ACC-2 (5 sends per number and 20 per IP per hour, 60 s resend, 5 wrong codes), ACC-3 (5 per number, 50 per IP per 15 min), ACC-4 (5 wrong current passwords per 15 min, shared with the phone form), GUEST-5 (5 per 15 min per IP and per order, 20 per order per 24 h), PAY-1 (5 QR codes per order per 15 min), area check 60/min/IP, place search 30/min/user | Two PRD limits had no test: OTP **20 per IP per hour**, unlock **20 per order per 24 hours** | **fixed**: `tests/unit/otp_service.spec.ts` "send limits: max 20 sends per IP per hour (ACC-2)", `tests/unit/order_service.spec.ts` "one order is blocked after 20 wrong tries in 24 hours …" |
| 4. OTP keyed hash, constant-time compare, never logged | `app/services/otp_service.ts` (`createHmac('sha256', APP_KEY)` of `purpose:phone:code`, `timingSafeEqual`); `tests/unit/otp_service.spec.ts`, `tests/unit/whatsapp_service.spec.ts` "outside development, logging masks phone and never logs message text" | The message text (with the code) is logged only when `NODE_ENV=development` and the number is outside `WHATSAPP_ALLOWED_PHONES`: the development log driver | **accepted**: development-only by design (it is how a developer reads a code without Fonnte); production and test never log text |
| 5. Webhooks | `PaymentService.verifyWebhookSignature` (HMAC-SHA256 of the raw body, `X-Belibayar-Signature`), status confirmed with `inquiryStatus`, `applyQrisStatus` idempotent, amount compared with the bill (`amount_mismatch`), partial unique index `payments_one_paid_per_order_unique`; tests `tests/functional/payments.spec.ts` "PAY-2: webhook verifies X-Belibayar-Signature, confirms via inquiry, and is idempotent", `tests/unit/payment_service.spec.ts` "applyQrisStatus handles paid, amount_mismatch, refund_due, and idempotency" | none | **accepted** as is |
| 6. Uploads | `ProofPhotoService`: 8 MB limit, magic-byte check (JPEG/PNG/WebP), stored under `UPLOAD_DIR` outside `public/`, path traversal refused, served by `GET /foto-bukti/:id` after `OrderPolicy.view`; tests in `tests/unit/proof_photo_service.spec.ts` and `tests/functional/proof_photos.spec.ts` | none | **accepted** as is; the production volume for `UPLOAD_DIR` comes in stop 3 |
| 7. Secrets in env, validated; phones masked in logs | `start/env.ts`; `stop1-logger-grep.log` (every logger call naming a phone passes `masked` / `maskPhone`); the multi-line calls in `reminder_service.ts` and `workshop_service.ts` checked by reading (they pass `masked` / `maskPhone(...)`) | Every feature key was optional, so production could start half-configured (WhatsApp on without `FONNTE_TOKEN` drops every message; Belibayar keys without the webhook secret reject every webhook; `SESSION_DRIVER=cookie` puts pending sign-ups in the browser) | **fixed** (D139): `productionEnvProblems` refuses to boot; `tests/unit/production_env.spec.ts`. `.env.example`'s Turnstile comment said the thesis deployment turns it off; corrected (production keeps it on) |
| 8. Outside services receive only shared.md §11 | Payloads read in `whatsapp_service.ts` (`target`, `message`, `countryCode`), `captcha_service.ts` (`secret`, `response`, `remoteip`), `payment_service.ts` (charge: `reference`, `amount`, `pay_method`, `static_qr`, `customer_name`, `customer_email`, `expired_time`, `callback_url`; cancel: `reference`, `reason`; status: reference in the URL) | **The Belibayar placeholder email was `<phone>@pelanggan.umimaclean.id`: the full phone number went to Belibayar**, which §11 does not allow (D120 had chosen it) | **fixed** (D137): keyed hash; tests assert the payload keys of Fonnte and Turnstile and that the email no longer contains the number |

### Self-review: NFR-1…NFR-7

| NFR | What was checked | Finding | Result |
| --- | --- | --- | --- |
| NFR-1 Security | the table above | as above | as above |
| NFR-2 Accessibility | axe runs of earlier milestones | the full per-page pass and keyboard pass are stop 2 | **stop 2** |
| NFR-3 Performance | public pages are server-rendered (Inertia SSR), the landing loads no map (`tests/functional/area_check.spec.ts` "the landing no longer loads district shapes"), MapLibre is loaded only by the components that draw a map | none | **accepted** as is; a production-build measurement comes with the production image in stop 3 |
| NFR-4 Reliability | Belibayar charge, status re-check and cancel; Fonnte; OSRM table and route; Turnstile; map data (`tests/functional/places.spec.ts` "Place search without OSM data") | (a) A Belibayar network error (`fetch failed`) or a non-JSON answer escaped `chargeQris` / `inquiryStatus` as a raw `TypeError`/`SyntaxError`; the pay page flashed its English message, the owner's "Cek ulang" fell to the 500 page. (b) In production a service `Exception` on any action (e.g. "Tugas … sedang dipegang oleh staf lain.") answered with a bare status outside the page. (c) Fonnte, OSRM and Turnstile failures were handled in code but not tested with the service unreachable | (a)+(b) **fixed** (D138): `#belibayarUnreachable`, handler turns refusals into a toast on the same page; (c) **fixed**: tests "NFR-4: Belibayar unreachable …" (customer pay and owner re-check, then `/` and `/pesanan/:id` still 200), "Fonnte gets only the number and the text; Fonnte unreachable never throws", "RoutingService with OSRM unreachable", "Turnstile unreachable refuses the form with an Indonesian message" |
| NFR-5 Auditability | `OrderService.transitionOrder` appends an `order_events` row and, for staff/owner actors, an `activity_logs` row; payment corrections and reconciliation actions log `payments.*` | none | **accepted** as is |
| NFR-6 Language | grep of `inertia/` for English visible and screen-reader text; every flash, `Exception`, `fieldError` and limiter message in `app/` and `start/`; VineJS messages; Bouncer, Shield and status pages | (a) VineJS rules without a message fell back to English (`regex`, `positive`, `withoutDecimals`, `range`, `in`, `fixedLength`, `distinct`, `date`, `accepted`, `nonNegative`, `array.*`, generic `sameAs`). (b) "Access denied" (Bouncer) and "Invalid or expired CSRF token" (Shield). (c) The shadcn carousel's "Previous slide" / "Next slide" and `aria-roledescription="carousel"`. 404 and 500 pages were already Indonesian | **fixed**: (a) fallbacks in `start/validator.ts` + `tests/unit/validation_messages.spec.ts`; (b) D138 + `tests/functional/error_messages.spec.ts`; (c) "Sebelumnya", "Berikutnya", "korsel" |
| NFR-7 Devices | layouts are mobile-first since M1b; staff screens tested at phone width in earlier milestones | none new | **stop 2** journeys run at phone width for staff |

### Deterministic tests (D136)

Before: tests read the real clock (`DateTime.now()` in 34 test files); the MSG-2 test skipped a Sunday by hand, and opening-hours, slot and reminder-window tests depended on the hour. After: the runner's global setup moves Luxon to `TEST_START` (Wednesday 2027-03-10 10:00 WIB) and lets it run on; the global teardown restores it; each browser context installs Playwright's clock at the same instant (`tests/browser/test_clock.spec.ts` proves the page and server agree within a minute). Tests of services with a `now` parameter pass a fixed time (`TEST_START` in the MSG-2 test and `tests/functional/orders.spec.ts`; the others already did).

Server clock audit (`stop1-clock-grep.log`): no `now()`, `CURRENT_DATE` or `CURRENT_TIMESTAMP` in SQL under `app/`, `start/`, `commands/`; every business time comes from Luxon or a `now` parameter and is passed to SQL as a parameter. Remaining raw clock uses, both correct on real time:

- `app/services/trip_service.ts:243`, `:265`: the OSRM plan cache TTL (a wall-clock cache lifetime).
- `app/services/payment_service.ts:362`: Belibayar's `X-Timestamp` header (must match Belibayar's real clock).

Postgres column defaults (`created_at`) are not used for business decisions; Lucid fills timestamps through Luxon.

### Fixes and workarounds classified

- `CaptchaService` refused the literal tokens `invalid_token` / `invalid` before calling Turnstile: a test shortcut in production code, **(c) dropped**; its tests now stub `fetch`.
- Four `try/catch` blocks in `payments_controller.ts` and `counter_payments_controller.ts` flashed any `error.message`: **(c) dropped** in favour of D138 (they could show "fetch failed").

### Run & view

```sh
node ace test --files tests/unit/trusted_proxy.spec.ts --files tests/functional/area_check.spec.ts
node ace test --files tests/functional/payments.spec.ts --files tests/functional/error_messages.spec.ts
node ace test --files tests/browser/test_clock.spec.ts
```

To see D138 in the browser: sign in as staff, open a walk-in order's pay page, enter less cash than the total and press "Terima tunai": the page stays and a toast says "Uang tunai yang diterima kurang dari total tagihan."

### How it works

A refused action, from the click back to the page (D138):

```text
button (Inertia POST) → route → middleware → controller → service throws new Exception('…', { status: 409 })
→ HttpExceptionHandler.handle: Exception without E_* code + X-Inertia + not GET
→ session.flash('error', message) → redirect back → Inertia reloads the page → FlashToasts shows the toast
```

Belibayar unreachable: `fetch(...)` rejects → `.catch(#belibayarUnreachable)` logs `Belibayar request error` with the reference and throws the Indonesian 502 `Exception` → the handler path above.

### Code tour

- `tests/helpers/clock.ts`: `TEST_START`, `startTestClock`, `stopTestClock`.
- `tests/bootstrap.ts`: clock in the global setup/teardown; Playwright clock per browser context.
- `app/exceptions/handler.ts`: refused actions as toasts; Indonesian Bouncer and CSRF refusals.
- `app/services/payment_service.ts`: keyed-hash placeholder email; `#belibayarUnreachable` on charge and status.
- `app/controllers/payments_controller.ts`, `app/controllers/counter_payments_controller.ts`: catches removed.
- `app/services/captcha_service.ts`: test shortcut removed.
- `start/env.ts`: `productionEnvProblems`.
- `start/validator.ts`: Indonesian fallbacks for every rule in use.
- `inertia/components/ui/carousel.tsx`: Indonesian screen-reader text.
- Tests: `tests/unit/{trusted_proxy,otp_service,order_service,captcha_service,payment_service,whatsapp_service,routing_service,production_env,validation_messages,msg2_no_staff_messages}.spec.ts`, `tests/functional/{area_check,payments,walk_in_payments,proof_photos,error_messages,orders}.spec.ts`, `tests/browser/test_clock.spec.ts`.

### Decisions & deviations

- D136 test clock; D137 placeholder email (changes D120); D138 refusals in Indonesian on the same page; D139 production env check.
- Deviation: the PLAN names "PostGIS 3.7"; the bump is asked of the owner first because it recreates the development database container.

### Known limitations / deferred

- CSP not enabled (open question).
- The `staff`/`admin` middleware answer a wrong role with a plain-text 403 "Akses ditolak." (Indonesian, but without the layout).
- `npm audit`: `minimatch` advisory chain not reachable, no fix in `write-excel-file` 4.x yet.
- No schema change was needed in stop 1.
