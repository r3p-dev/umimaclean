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

## Stop 2 — Journeys, accessibility, Content Security Policy

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| §1.2 rule 1: enforced CSP with a per-request nonce; a violation anywhere fails the browser test | PASS | `stop2-journeys-a11y-csp` (below); whole suite in `stop2-check-run3` | see below; D140 |
| CSP covers a map with MapLibre's worker and PMTiles, Turnstile (test keys, its iframe), the QRIS page with Transmit, an Excel download, wa.me links | PASS | same run: `customer_journey` (map + PMTiles when `public/tiles/bandung-raya-20261112.pmtiles` exists, Turnstile, QRIS live), `staff_journey` (trip map, wa.me), `owner_journey` (download), `guest_journey` (wa.me in a new tab) | see below |
| One journey per role (GUEST-1, GUEST-4, GUEST-6, GUEST-10, CUST-1, CUST-5…CUST-7, CUST-10, CUST-11, CUST-14, PAY-1, PAY-2, STAFF-1, STAFF-3, STAFF-4, STAFF-7…STAFF-10, STAFF-12…STAFF-14, OWN-3, OWN-5, OWN-11, OWN-12) | PASS | same run | see below |
| NFR-2: axe (WCAG 2.1 A/AA, incl. contrast) on every page of `start/routes.ts` at 360 and 1440 px | PASS | same run, `every_page_axe.spec.ts` | coverage table below |
| NFR-2: keyboard pass (tab order, visible focus, dialogs and sheets trap and return focus, Escape closes) | PASS | same run, `keyboard_pass.spec.ts` | see below |
| React hydration and nesting errors fail the browser suite; `Note` no longer nests blocks in `<p>` | PASS | same run, `content_security_policy.spec.ts` | see below |
| No OSRM, no deprecation warning, the run ends by itself | PASS | `stop2-check-run3` | see below |
| `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M12 stop2-check-run3 -- sh -c 'npm run check && npm run knip'` (`stop2-check`: FAIL, see Hang below) | see below |
| D140, D141 | decision recorded | — | `docs/ARCHITECTURE.md` §7 |

Command of `stop2-journeys-a11y-csp` (screenshots with `EVIDENCE_MILESTONE=M12`):

```sh
EVIDENCE_MILESTONE=M12 node scripts/evidence_run.ts M12 stop2-journeys-a11y-csp -- node ace test browser \
  --files tests/browser/journeys/guest_journey.spec.ts --files tests/browser/journeys/customer_journey.spec.ts \
  --files tests/browser/journeys/staff_journey.spec.ts --files tests/browser/journeys/owner_journey.spec.ts \
  --files tests/browser/journeys/every_page_axe.spec.ts --files tests/browser/journeys/keyboard_pass.spec.ts \
  --files tests/browser/content_security_policy.spec.ts
```

```text
 PASSED 

Tests  15 passed (15)
 Time  4m

exit 0
```

The React-error self-check logs its own message on purpose (then clears it):

```text
✔3:16:46 PM [vite] (client) [console.error] In HTML, <div> cannot be a descendant of <p>. This will cause a hydration error.
```

`stop2-check-run3` (`npm run check && npm run knip`):

```text
ok   lint (46s)
ok   typecheck (16s)
ok   test (793s)

> umimaclean@0.11.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

In that run's full test log (`tmp/check/test.log`, 521 passed): no `DeprecationWarning`; `ECONNREFUSED` only for `127.0.0.1:59999` (the deliberate NFR-4 routing test, 2 calls); "Transmit SSE reconnect attempt" only as `[console.warn]` when a test's browser context closes; the one "cannot be a descendant" line is the self-check above.

### axe on every page

`every_page_axe.spec.ts` reads every GET route from the router, leaves out those that answer JSON, a file or a redirect (`/__transmit/events`, `/area/cek`, `/area/cek-titik`, `/robots.txt`, `/sitemap.xml`, `/tempat`, `/foto-bukti/:id`, `/staf/transaksi/cari-pelanggan`, `/admin/ekspor/*`), visits each remaining page as the right role (without redirect), runs axe at 360 and 1440 px, and fails if any page route was not visited. The 404 and 500 pages are checked through `/_preview/404` and `/_preview/500` (outside production a real error shows the debug page). Excerpts of its table (all 58 rows say `pass`):

```text
axe coverage (route → result):
/                                pass
/syarat                          pass
/privasi                         pass
/pesanan/:id                     pass
/pesanan/:id/bayar               pass
/pesanan/:id/struk               pass
/masuk                           pass
/staf/masuk                      pass
/daftar                          pass
/lupa-kata-sandi                 pass
/kata-sandi-baru                 pass
/verifikasi                      pass
/beranda                         pass
/pesan                           pass
/pesan/konfirmasi                pass
/pesanan                         pass
/profil                          pass
/profil/ubah                     pass
/profil/nomor                    pass
```

```text
/staf/jemput/tugas               pass
/staf/antar/tugas                pass
/staf/transaksi/:id/bayar        pass
/admin/pesanan/:id               pass
/admin/rekonsiliasi              pass
/admin/pelanggan                 pass
/admin/pengaturan/area           pass
/_preview/404                    pass
/_preview/500                    pass
```

### Keyboard pass

Automated (`keyboard_pass.spec.ts`): Tab through `/` (30 stops), `/masuk`, `/beranda`, `/staf` at 360 px and `/admin`; every stop must show a focus indicator (outline or the ring's box-shadow) and come after the previous one in document order (no positive `tabindex`). The staff menu sheet (360 px), the owner navigation sheet (360 px) and the owner's cancel dialog are opened with Enter; focus must stay inside for 12 Tabs, Escape must close, and focus must return to the button that opened it.

Finding fixed: the price list's tab panel on `/` is a tab stop (React Aria's tabs pattern, when the panel has no focusable content) but had no focus style; `TabsContent` now shows the ring (`inertia/components/ui/tabs.tsx`; the same component on `/staf/proses`).

By hand, for the owner (any browser): on `/`, press Tab from the address bar; the stops follow the page from top to bottom and each shows a ring. On `/staf` at phone width, Tab to "Menu", press Enter: the sheet opens with focus inside; Tab cycles inside it; Escape closes it and the ring is back on "Menu". On an owner order, "Batalkan Pesanan" → the same with the dialog.

### Content Security Policy

The policy (D140) is sent on every page; the browser tests record each `securitypolicyviolation` event and CSP console message and fail the test (`tests/helpers/page_problems.ts`). Findings while turning it on:

- Japa's `suite.onTest` does not reach tests inside `test.group`, so the first guard silently checked only top-level tests; it now also hooks `suite.onGroup`, and a self-test proves a violation is recorded.
- Server-rendered `style` attributes were blocked (`style-src-attr`): loosened to `'unsafe-inline'` for attributes only.
- Sonner's `<style>` has no nonce: allowed by two hashes. Inertia's progress-bar `<style>` now gets the nonce (`nonce` option in `inertia/app.tsx`).
- The QRIS panel showed Belibayar's `qr_url` PNG for a moment before drawing the QR itself: now it draws only from `qr_content` (a link to the PNG remains when the content is missing), so Belibayar's image host is not allowed.
- Vite's hot-reload socket: allowed only outside production.

### Fixes from the owner's review of the first full browser run

- **Hang**: the suite's HTTP server waited for open Transmit streams when closing; `tests/bootstrap.ts` now closes the server's open connections as it closes. (A first attempt with Transmit's `closeAllStreams()` broke live updates for the next suite, since Transmit cannot reopen: `stop2-check` failed the five live-update tests, kept below.) Browser tests have a 60 s limit (`adonisrc.ts`, was 300 s). The come-back reminder sender (D131) uses no timer in tests (`app.inTest` resolves its delay at once) and has nothing left running after its batch.
- **OSRM**: `.env.test` sets `OSRM_URL=` and `tests/helpers/fake_routing_service.ts` (straight-line routes) is swapped in for every test; `tests/unit/routing_service.spec.ts` still tests the unreachable case on purpose (port 59999). `staff_trips_flow` uses the real service with no URL for its "Urutan belum dioptimasi" check.
- **`Note`**: renders `<div role="note">` (it held `<p>`/`<div>` on `/admin/pelanggan`); React hydration and nesting errors now fail the browser suite.
- **pg deprecation**: `--trace-deprecation` pointed to `TripService.getStaffHomeSummary`'s `Promise.all` under the tests' global transaction; all seven `Promise.all` over queries now run in turn (D141).
- **Contrast at 360 px on `/admin/pengaturan`** (`m10b_stop1_flow`, failed in `stop2-check-run2`, and at times before): axe ran while the new-staff dialog was still fading out (`data-exiting="true"`) and measured white text over the overlay (1.01:1). The test now waits until the dialog is gone; three runs in a row pass. The page itself passes (`every_page_axe`).
- **"Transmit SSE reconnect attempt 1"**: appears only when a test ends and its browser context closes (a probe left a page idle 8 s and navigated: no message); logged with `console.warn` now, "reconnect failed" stays an error.

### Screens

- `tmp/evidence/M12/screenshots/landing-pricing-focus-360.png`: landing price list at 360 px, keyboard focus on the Sepatu panel shows the blue ring around the list.
- `tmp/evidence/M12/screenshots/landing-pricing-focus-1440.png`: same at 1440 px, two columns inside the ring.
- `tmp/evidence/M12/screenshots/walk-in-short-cash-360.png`: walk-in cashier at 360 px, 1000 entered for a Rp95.000 bill, "Uang tunai yang diterima kurang dari total tagihan." under the field.
- `tmp/evidence/M12/screenshots/walk-in-short-cash-1440.png`: same at 1440 px with the staff sidebar.

### Run & view

```sh
node ace test browser --files tests/browser/journeys/customer_journey.spec.ts
node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts
node ace test functional --files tests/functional/content_security_policy.spec.ts
```

To see the policy: `npm run dev`, open any page, DevTools → Network → the document → Response headers → `content-security-policy`; the Console stays free of CSP messages.

### Code tour

- `config/shield.ts`: the policy (D140).
- `resources/views/inertia_layout.edge`: nonce to Vite and the `csp-nonce` meta; `inertia/app.tsx`: Inertia's `nonce`.
- `inertia/components/molecules/qris_payment_panel.tsx`: QR only from `qr_content`.
- `inertia/components/atoms/note.tsx`, `inertia/components/ui/tabs.tsx`, `inertia/lib/transmit_client.ts`.
- `app/services/trip_service.ts`, `app/services/reminder_service.ts`, `app/controllers/{orders,walk_in_orders,store_settings}_controller.ts`: queries in turn (D141).
- `tests/helpers/page_problems.ts`, `tests/helpers/fake_routing_service.ts`, `tests/bootstrap.ts`, `adonisrc.ts`, `.env.test`.
- `tests/browser/journeys/`: `journey_helpers.ts`, one journey per role, `every_page_axe.spec.ts`, `keyboard_pass.spec.ts`; `tests/browser/content_security_policy.spec.ts`, `tests/functional/content_security_policy.spec.ts`.
- Adjusted: `tests/browser/{auth_flow,settings_flow,addresses_flow}.spec.ts` (no string `waitForFunction`, which the policy's missing `unsafe-eval` blocks), `tests/browser/staff_trips_flow.spec.ts`, `tests/unit/trip_service.spec.ts`.
- Docs: `docs/ARCHITECTURE.md` §6.6, D140, D141; `docs/SETUP.md` §5 (Cloudflare zone settings).

### Known limitations / deferred

- PMTiles under the CSP is covered only where the base-map file exists locally (it is not committed); without it the map journey still checks MapLibre's worker. Run with the file present in stop 3 (`stop3-pmtiles-csp`).
- Sonner's two hashes must be updated when a Sonner update changes its CSS (the browser suite fails until then).
- `owner_stop3_flow` failed once (a `waitForLoadState` timeout) in an early CSP run and passed on every rerun since.
- No schema change in stop 2.

## Stop 3 — Release

### Follow-ups from the owner's review of stop 2

| Criterion | Status | Command | Notes |
|---|---|---|---|
| PMTiles base map under the enforced CSP (map file present locally, `public/tiles/bandung-raya-20261112.pmtiles`, 64.9 MB, not committed) | PASS | `node scripts/evidence_run.ts M12 stop3-pmtiles-csp -- node ace test browser --files tests/browser/journeys/customer_journey.spec.ts` | both customer journeys load the file through MapLibre's worker (range request, HTTP 206); no CSP or React problem was recorded |
| A Sonner toast shows under the enforced CSP, so a Sonner update that changes its `<style>` fails a test | PASS | same run | the journey now waits for `[data-sonner-toast]` "Alamat disimpan."; D140 says to recompute the hashes on every Sonner bump |
| `qr_url` without `qr_content` is offered as a link, never loaded as an image | PASS | `node ace test browser --files tests/browser/payments_flow.spec.ts` (iteration run, not through the runner; 4 passed) | it runs again in the final `npm run check`; Belibayar's "Generate QR" page cited in D140 |

Excerpt from `tmp/evidence/M12/logs/stop3-pmtiles-csp.log`:

```
# command: node ace test browser --files tests/browser/journeys/customer_journey.spec.ts
# commit: 2f40138
PMTiles bandung-raya-20261112.pmtiles: HTTP 206 (GET)
4:46:32 PM [vite] (client) [console.warn] Transmit SSE reconnect attempt 1
{"level":30,"time":1797068793849,"pid":78547,"hostname":"fedora","name":"umimaclean","ignored":false,"changed":true,"msg":"Payment webhook processed"}
PMTiles bandung-raya-20261112.pmtiles: HTTP 206 (GET)
 PASSED 

Tests  2 passed (2)
 Time  21s

exit 0
```

### Checklist

| Criterion | Status | Command | Notes |
|---|---|---|---|
| Liveness and readiness probes, no personal or process data, no session per probe (D143) | PASS | `tests/functional/health.spec.ts` in the final check; production image: `stop3-image-run2`, `stop3-production-smoke2`, `stop3-image-run3` | `/health/live` → `{"status":"ok"}`; `/health/ready` → names and statuses only; no `set-cookie` |
| Production `Containerfile`: two stages, Node 24.24.0 by digest, non-root, `HEALTHCHECK` on liveness (D142) | PASS | `node scripts/evidence_run.ts M12 stop3-image-build -- podman build --format docker -t localhost/umimaclean:stop3 .`; `stop3-image-run2` (production mode against the development database, read-only probes) | image 581 MB, `User: node`, health check kept; production CSP has `connect-src 'self'` only |
| Quadlet pod and units valid | PASS | `QUADLET_UNIT_DIRS=$PWD/deploy /usr/libexec/podman/quadlet -dryrun -user` (not through the runner: a generator check, no project command) | five services generated; the pod unit `Wants=` every member container, which is why the jobs use `podman exec` (D144) |
| Production steps of `docs/SETUP.md` §5 end to end in a throwaway pod: PostGIS 3.7 database, migrations, seed twice, OSM data as the app's role, OSRM, PMTiles, probes, jobs, volumes | PASS | `node scripts/evidence_run.ts M12 stop3-production-smoke2 -- sh <scratch>/smoke_pod.sh` | pod `umc-smoke`, port 3398, own volumes, removed afterwards; the development database container was not touched |
| The client IP behind a proxy on loopback reaches the per-IP limits (D144) | PASS | same run | a request with `X-Forwarded-For: 203.0.113.7` from inside the pod is counted under that IP; through the real tunnel: `docs/SETUP.md` §5.7 (NOT RUN: no tunnel here) |
| Daily backup and restore commands (`docs/SETUP.md` §5.8) | PASS (second run) | `stop3-backup-restore` (FAIL: `must be owner of extension unaccent`), `stop3-backup-restore2` | the dump now leaves out extensions (`--exclude-extension='*'`); restore as the app's role brings back the price list, the OSM tables and a proof photo |
| PostGIS 3.6 → 3.7 in place (`docs/SETUP.md` §5.9), on a throwaway container | PASS | `node scripts/evidence_run.ts M12 stop3-postgis-upgrade -- sh <scratch>/postgis_upgrade.sh` | same volume under `18-3.6`, then `18-3.7`, `ALTER EXTENSION postgis UPDATE` → `3.7.0`, data intact; the owner runs it on the shared server |
| Live Belibayar sandbox round trip | NOT RUN | `stop3-belibayar-sandbox`, `stop3-belibayar-sandbox-ipv4`, `stop3-belibayar-sandbox-script` | keys present and `byr_test_` (values never printed); Belibayar refused: first over IPv6, then "IP … tidak ada di IP whitelist merchant". Owner: whitelist this machine's IPv4, then `node --env-file=.env --dns-result-order=ipv4first --no-network-family-autoselection scripts/belibayar_sandbox_check.ts` |
| PostGIS `18-3.7` in `compose.yaml`, ARCHITECTURE §6.1, DEPENDENCIES, the production unit | decision recorded | — | D3 revisited |
| No schema change in M12 stop 3 | PASS | `git status` | no migration touched |
| `npm run check && npm run knip` once at the end | PASS (second run) | `node scripts/evidence_run.ts M12 stop3-check -- sh -c 'npm run check && npm run knip'` (FAIL, 2 tests, see findings), then `stop3-check-run2` | 524 passed; 0 `DeprecationWarning` and no browser problem in `tmp/check/test.log`; `ECONNREFUSED` only on the deliberate port 59999 |
| The image rebuilt after the health fixes | PASS | `node scripts/evidence_run.ts M12 stop3-image-run3 -- sh <scratch>/run_image.sh` | same probes and health check as `stop3-image-run2` |
| D142–D145 | decision recorded | — | `docs/ARCHITECTURE.md` §7 |

Excerpt from `tmp/evidence/M12/logs/stop3-check-run2.log`:

```
ok   lint (47s)
ok   typecheck (17s)
ok   test (790s)

> umimaclean@1.0.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

Excerpt from `tmp/evidence/M12/logs/stop3-image-run2.log` (production mode, read-only against the development database; nonces shortened by the script):

```
== GET /health/live
HTTP/1.1 200 OK
{"status":"ok"}

== GET /health/ready
{"status":"ok","checks":[{"name":"Disk space check","status":"ok"},{"name":"Memory heap check","status":"ok"},{"name":"Database health check (postgres)","status":"ok"}]}
HTTP 200
== podman healthcheck run
healthy
== process user
node
```

Excerpt from `tmp/evidence/M12/logs/stop3-production-smoke2.log` (the seed's one-time password is masked by the script):

```
postgis 3.7.0, 18.7
Migrated in 273 ms
Akun pemilik: +62 812 0000 0099 / <password> -> /staf/masuk (ganti kata sandi setelah masuk)
Data awal sudah ada; seeder produksi tidak dijalankan lagi.
users 1, admins 1
orders 0
services 22
service_areas 64
pickup_slots 18
osm tables 3
GET /tiles/bandung-raya-20261112.pmtiles HTTP 206
healthcheck healthy
OSRM from the app container: HTTP 200 Ok
rlflx:areaCheck_area_check_203.0.113.7
[ info ] WhatsApp dinonaktifkan (WHATSAPP_ENABLED=false); pengingat pembayaran dilewati.
[ info ] Pembersihan foto bukti selesai: 0 dihapus, 0 sudah hilang.
node 755 /app/storage/uploads
uploads writable
touch: cannot touch '/app/public/tiles/x': Read-only file system
exit 0
```

Excerpt from `tmp/evidence/M12/logs/stop3-backup-restore2.log`:

```
== damage: delete the price list and the photo
DELETE 22
== restore (SETUP §5.8)
services 22
users 1
osm tables 3
tables not owned by umimaclean: 1
proof
```

The one table not owned by the app's role is, by elimination, PostGIS's own `spatial_ref_sys` (created with the extension by the superuser); not checked by name.

Excerpt from `tmp/evidence/M12/logs/stop3-postgis-upgrade.log`:

```
== 18-3.6
POSTGIS="3.6.4 94d984b" [EXTENSION] PGSQL="180" GEOS="3.14.1
== 18-3.7, same volume
POSTGIS="3.7.0 1fdbb1c"
ALTER EXTENSION
3.7.0
Coblong|POINT(107.61 -6.89)
18.7 (Debian 18.7-1.pgdg13+5)
```

Excerpt from `tmp/evidence/M12/logs/stop3-belibayar-sandbox-ipv4.log` (the address replaced with `<ip>` here):

```
charge: HTTP 403 success false messages "IP <ip> tidak ada di IP whitelist merchant — daftarkan IP ini di dashboard, atau pastikan permintaan dikirim dari IP yang sudah terdaftar"
simulate: HTTP 403 success false
inquiry: HTTP 403 success false status undefined
```

### Findings fixed in stop 3

- **Health probes as routes opened a session** (`set-cookie: XSRF-TOKEN`, `adonis-session` on `/health/live`): with the database session store, a session row every 30 s. The probes moved to the first server middleware (D143); the functional test asserts no `set-cookie`.
- **The development seed in production** would have created the owner with `password123`, demo staff, customers and orders, and a second run would overwrite prices and add pickup slots again. Production now seeds the owner (random one-time password) and the reference data once (D145).
- **The service-area GeoJSON was not in the build** (`database/data/` was not a meta file), so the seed would have failed in the image; `adonisrc.ts` now copies it.
- **`--env-file` does not expand `${HOST}`**: the first image run failed on `APP_URL`; `docs/SETUP.md` §5.4 says to write plain values.
- **Restore as the app's role failed on the extensions**: the backup now leaves them out (§5.8).
- **First full check (`stop3-check`) failed, 522 passed, 2 failed**: (1) `/health/ready` answered 503 in the full suite: the heap check failed at AdonisJS's default 300 MB (466.69 MB in the test process) and the database check used a test's finished global transaction, because `DbCheck` keeps the client it was given when `start/health.ts` was first loaded. Fixed with explicit heap thresholds (500 MB warning, 1 GB failure) and loading `start/health.ts` as a preload at boot. (2) A hydration mismatch on the landing in `opening_hours_flow`: Playwright hides the caret for a screenshot by writing `style="caret-color: transparent"` on every input, and the screenshot ran before the page had hydrated. `tests/helpers/screenshots.ts` now passes `caret: 'initial'`. Both specs pass on their own; the health spec also passes after a spec that uses global transactions.

### Run & view

- Image: `podman build --format docker -t localhost/umimaclean:1.0.0 .`; probes: `curl -s http://127.0.0.1:3333/health/live` and `/health/ready` on a running app (also in development: `npm run dev`).
- Production: `docs/SETUP.md` §5, step by step; the units are in `deploy/`.
- `.adonisjs/`: the generated route registry now lists Transmit's three routes (`event_stream`, `subscribe`, `unsubscribe`), registered since M11; regenerated by the test run.
- The smoke scripts lived in the session's scratch folder; their steps are the commands of §5.5–§5.9 with throwaway names (`umc-smoke`, port 3398).

### Code tour (reading order)

1. `Containerfile`, `.containerignore`: the image (D142).
2. `app/middleware/health_probe_middleware.ts`, `start/health.ts` (preloaded from `adonisrc.ts`), `start/kernel.ts`: the probes (D143); `tests/functional/health.spec.ts`; `tests/helpers/screenshots.ts` (`caret: 'initial'`).
3. `deploy/umimaclean.pod` and the four `.container` units; the two `.service`/`.timer` pairs; `deploy/create_database.sql` (D144).
4. `database/seeders/main/index_seeder.ts`, `database/seeders/user_seeder.ts`, `adonisrc.ts` (`database/data/**`): the production seed (D145).
5. `scripts/belibayar_sandbox_check.ts`: the sandbox round trip.
6. `compose.yaml`: PostGIS `18-3.7`.
7. `tests/browser/journeys/customer_journey.spec.ts` (toast under the CSP, PMTiles log line), `tests/browser/payments_flow.spec.ts` (`qr_url` fallback).
8. Docs: `docs/SETUP.md` §5, `docs/ARCHITECTURE.md` (§3, §6.1, §6.5, D3, D93, D140, D142–D145), `docs/DEPENDENCIES.md`, `docs/PLAN.md`, `CHANGELOG.md`, `.env.example`.

### Known limitations / deferred

- Not run here: the Cloudflare tunnel itself, the Quadlet units under systemd (validated with the generator and replayed with `podman run` in a pod), `\password` (interactive), the live Belibayar sandbox round trip (IP whitelist).
- The shared development server still runs PostGIS 3.6 until the owner follows §5.9; tests ran against it, while the migrations, seed and OSM refill ran on 3.7 in the smoke pod.
- Production pulls `docker.io/postgis/postgis` and `docker.io/cloudflare/cloudflared` directly (D93's mirror only matters for the CI deploy tooling).
- The image is 581 MB (`node_modules` of production dependencies, MapLibre's 1.1 MB chunk); not optimized further.
- From 1.0.0 on, schema changes need new migration files.
