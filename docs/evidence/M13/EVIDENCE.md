# M13 evidence: Redesign from the approved designs (Stop 1: foundation)

Date: 2026-12-17. Commit: 20d82a6 (+ uncommitted changes listed in each log header).

## Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Restyled `ui/` primitives across customer, staff (D130 sheet), owner at 360/1440 px | PASS | `EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop1-ui-roles-settled -- node ace test browser --files tests/browser/m13_stop1_ui.spec.ts` | see below |
| Look and feel: one `h1`, `lang="id"`, no outside hosts, light theme, focus ring (`look.spec.ts`) | PASS | `EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop1-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility: axe on every route at 360/1440 px (`every_page_axe.spec.ts`) | PASS | `EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop1-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M13 stop1-check-v5 -- sh -c 'npm run check && npm run knip'` | see below |
| D146 recorded for restyled `ui/` primitives | decision recorded | `docs/ARCHITECTURE.md` §7 (D146) | — |

Excerpt for `stop1-ui-roles-settled` (`tmp/evidence/M13/logs/stop1-ui-roles-settled.log`):

```text
browser / M13 stop 1: ui primitives across roles (tests/browser/m13_stop1_ui.spec.ts)
❯ Already up to date
[ success ] Truncated tables successfully
10:47:50 AM [vite] (ssr) connected.
  ✔ customer home, staff home (with D130 sheet), and owner orders render without overflow at 360 and 1440 (11s)
❯ Reverted 20 migrations (92 ms)

 PASSED 

Tests  1 passed (1)
 Time  11s

exit 0
```

Excerpt for `stop1-look` (`tmp/evidence/M13/logs/stop1-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (507.85ms)
❯ Reverted 20 migrations (98 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop1-axe` (`tmp/evidence/M13/logs/stop1-axe.log`):

```text
/_preview/og                     pass
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (344.59ms)
❯ Reverted 20 migrations (95 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

Excerpt for `stop1-check-v5` (`tmp/evidence/M13/logs/stop1-check-v5.log`):

```text
> umimaclean@1.0.0 check
> node scripts/check.ts

ok   lint (45s)
ok   typecheck (16s)
ok   test (797s)

> umimaclean@1.0.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

## Run & view

- Tests: `EVIDENCE_MILESTONE=M13 node ace test browser --files tests/browser/m13_stop1_ui.spec.ts`
- Seeded accounts used in `m13_stop1_ui.spec.ts`: customer `082111223344`, staff `081312345678`, owner `081298765432` (password `password123`).

## Screens

Before restyling `inertia/components/ui/`:

- `/beranda` at 360 px (before): customer home with `rounded-xl` bordered cards, `rounded-md` buttons (`tmp/evidence/M13/screenshots/m13-stop1-before-customer-home-360.png`)
- `/beranda` at 1440 px (before): customer home 2-column grid with `rounded-xl` bordered cards (`tmp/evidence/M13/screenshots/m13-stop1-before-customer-home-1440.png`)
- `/staf` at 360 px (before): staff home with `rounded-xl` bordered cards and docked bottom bar (`tmp/evidence/M13/screenshots/m13-stop1-before-staff-home-360.png`)
- `/staf` at 1440 px (before): staff home with sidebar and `rounded-xl` bordered cards (`tmp/evidence/M13/screenshots/m13-stop1-before-staff-home-1440.png`)
- `/admin/pesanan` at 360 px (before): owner orders with `rounded-md` filter buttons, search input, and bordered list card (`tmp/evidence/M13/screenshots/m13-stop1-before-owner-orders-360.png`)
- `/admin/pesanan` at 1440 px (before): owner orders with dark sidebar, `rounded-md` filters, and bordered table card (`tmp/evidence/M13/screenshots/m13-stop1-before-owner-orders-1440.png`)

After restyling `inertia/components/ui/`:

- `/beranda` at 360 px (after): customer home with borderless `rounded-3xl` cards, no horizontal overflow (`tmp/evidence/M13/screenshots/m13-stop1-after-customer-home-360.png`)
- `/beranda` at 1440 px (after): customer home with borderless `rounded-3xl` cards and `rounded-full` primary CTA (`tmp/evidence/M13/screenshots/m13-stop1-after-customer-home-1440.png`)
- `/staf` at 360 px (after): staff home with borderless `rounded-3xl` cards and `rounded-full` CTA, no horizontal overflow (`tmp/evidence/M13/screenshots/m13-stop1-after-staff-home-360.png`)
- `/staf` at 1440 px (after): staff home with borderless `rounded-3xl` cards and `rounded-full` CTA (`tmp/evidence/M13/screenshots/m13-stop1-after-staff-home-1440.png`)
- `/staf` D130 menu sheet at 360 px (after): `rounded-t-3xl` bottom sheet with drag handle, all 7 nav links, map preference toggle, and Keluar button (`tmp/evidence/M13/screenshots/m13-stop1-after-staff-menu-sheet-360.png`)
- `/admin/pesanan` at 360 px (after): owner orders with `rounded-xl` search input, `rounded-full` filter buttons, borderless `rounded-3xl` list card, no overflow (`tmp/evidence/M13/screenshots/m13-stop1-after-owner-orders-360.png`)
- `/admin/pesanan` at 1440 px (after): owner orders with `rounded-xl` search input, `rounded-full` filter buttons, and borderless `rounded-3xl` list card (`tmp/evidence/M13/screenshots/m13-stop1-after-owner-orders-1440.png`)

## How it works

No routes, controllers, validators, services, models, props, or behavior changed in Stop 1. Only shared `inertia/components/ui/*.tsx` primitives and documentation were updated.

## Code tour

- `docs/CONVENTIONS.md` §9.3: design rules (colors, type, shapes, space, dos and don'ts)
- `docs/PRD/guest.md` (`GUEST-1`): open-now status moved from hero to footer opening-hours block
- `docs/ARCHITECTURE.md` §7 (D146): record of all restyled `ui/` primitives
- `docs/PLAN.md`: M13 added (target `1.1.0`) with Stop 1–3 and handoff
- `inertia/components/ui/{button,badge,card,input,textarea,combobox,input_group,tabs,toggle,toggle_group,accordion,carousel,dialog,sheet,dropdown_menu,switch,checkbox,sonner,field,label}.tsx`: restyled to v1.1.0 design rules
- `inertia/components/ui/{empty,alert}.tsx`: added via shadcn CLI (`no` new npm packages) and styled to design rules
- `tests/browser/m13_stop1_ui.spec.ts`: verifies customer home, staff home (including D130 bottom-sheet menu), and owner orders at 360 and 1440 px
- `tests/browser/owner_stop2_flow.spec.ts`, `tests/browser/walk_in_flow.spec.ts`: wait 400 ms before axe check so the dark pill Sonner toast finishes fading in

## Decisions & deviations

- **D146**: Restyled `inertia/components/ui/*.tsx` primitives once so pages only choose `variant` and `size`.
- No new npm packages were added by `shadcn add empty alert`.

## Known limitations / deferred

- Customer, staff, and owner pages will be redesigned in their own stops after the guest stops (Stop 2 landing, Stop 3 legal/auth/errors). No class-by-class overrides were added to existing pages (`customer/home.tsx`, `staff/home.tsx`, `admin/orders/index.tsx`).

---

## Stop 2: Landing (`/`, GUEST-1)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Landing (`/`) & shared footer on `/syarat` at 360/1440 px, no overflow, axe clean | PASS | `M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop2-landing-after-v2 -- node ace test browser --files tests/browser/m13_stop2_landing.spec.ts` | see below |
| Affected landing tests (`landing_pricing`, `opening_hours_flow`, `maps_flow`, `guest_journey`) | PASS | `node scripts/evidence_run.ts M13 stop2-landing-tests-v2 -- sh -c 'node ace test browser --files tests/browser/landing_pricing.spec.ts && node ace test browser --files tests/browser/opening_hours_flow.spec.ts && node ace test browser --files tests/browser/maps_flow.spec.ts && node ace test browser --files tests/browser/journeys/guest_journey.spec.ts'` | see below |
| Look and feel (`look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility on every page (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check` (526 tests, lint, typecheck) + `stop2-knip` after removing unused `stars.tsx` | PASS | `node scripts/evidence_run.ts M13 stop2-check-v2 -- sh -c 'npm run check && npm run knip'` and `node scripts/evidence_run.ts M13 stop2-knip -- sh -c 'npm run lint && npm run typecheck && npm run knip'` | see below |

Excerpt for `stop2-landing-after-v2` (`tmp/evidence/M13/logs/stop2-landing-after-v2.log`):

```text
  ✔ landing (/) and /syarat render without overflow at 360 and 1440 (7s)
❯ Reverted 20 migrations (97 ms)

 PASSED 

Tests  1 passed (1)
 Time  7s

exit 0
```

Excerpt for `stop2-landing-tests-v2` (`tmp/evidence/M13/logs/stop2-landing-tests-v2.log`):

```text
browser / Journey: guest, from the landing page to an order link (GUEST-1, GUEST-4, GUEST-6) (tests/browser/journeys/guest_journey.spec.ts)
❯ Executed 1 seeders
12:09:25 PM [vite] (ssr) connected.
  ✔ landing, area check, WhatsApp link and unlocking an order with 4 digits (7s)
❯ Reverted 20 migrations (97 ms)

 PASSED 

Tests  1 passed (1)
 Time  7s

exit 0
```

Excerpt for `stop2-look` (`tmp/evidence/M13/logs/stop2-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (439.87ms)
❯ Reverted 20 migrations (94 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop2-axe` (`tmp/evidence/M13/logs/stop2-axe.log`):

```text
/_preview/og                     pass
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (339.82ms)
❯ Reverted 20 migrations (91 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

Excerpt for `stop2-check-v2` + `stop2-knip` (`tmp/evidence/M13/logs/stop2-check-v2.log`, `stop2-knip.log`):

```text
ok   lint (47s)
ok   typecheck (16s)
ok   test (800s)

> umimaclean@1.0.0 knip
> knip
exit 0
```

### Screens (Stop 2)

Before:

- `/` at 360 px (before): old landing with badge/open-now/area-form in hero, 3-col items on mobile, inline pricing list (`tmp/evidence/M13/screenshots/m13-stop2-before-landing-360.png`)
- `/` at 1440 px (before): old landing with area-form in hero and ungrouped sections (`tmp/evidence/M13/screenshots/m13-stop2-before-landing-1440.png`)
- `/syarat` at 360 px (before): legal page with old navbar and old footer (`tmp/evidence/M13/screenshots/m13-stop2-before-syarat-360.png`)

After:

- `/` at 360 px (after): white navbar (logo, Masuk, Pesan), hero with compare slider, full-width blue area band, swipe carousels (`Barang yang kami cuci`, `Kata pelanggan`) with hint, dark `Cara kerjanya`, pill-tab `Layanan & harga`, accordion FAQ, blue `FinalCta`, white footer with hours & open-now status (`tmp/evidence/M13/screenshots/m13-stop2-after-landing-360.png`)
- `/` at 1440 px (after): desktop navbar (`Cara Kerja`, `Harga`, `FAQ`, `Masuk`, `Pesan Penjemputan`), 2-col hero, full-width blue area band, 3-col items, 4-col dark block, sticky-left pricing with pill tabs, 3-col reviews, 2-col FAQ, blue `FinalCta`, 4-col footer (`tmp/evidence/M13/screenshots/m13-stop2-after-landing-1440.png`)
- `/syarat` at 360 px (after): legal page with new navbar and new footer, no horizontal overflow (`tmp/evidence/M13/screenshots/m13-stop2-after-syarat-360.png`)

### Code tour & decisions (Stop 2)

- `inertia/components/organisms/site_header.tsx`: desktop links (`Cara Kerja`, `Harga`, `FAQ`, `Masuk`, `Pesan Penjemputan`); mobile (`< sm`) shows logo, `Masuk`, and `Pesan` (kept 44 px tap target; prompt overrode mobile HTML mockup which omitted the CTA).
- `inertia/components/organisms/site_footer.tsx`: Tabler contact icons, `Jam buka` with `Libur` instead of `tutup` + open-now status (`GUEST-1`), `Akun` and `Info` columns, copyright + `Masuk tim Umima` + photo credit.
- `inertia/components/organisms/landing/{hero,area_band,laundry_items,how_it_works,pricing_section,reviews_section,faq_section,final_cta}.tsx`, `inertia/pages/home.tsx`: alternating section backgrounds, pill `InputGroup` area check (`area_check_form.tsx`), `Carousel` on mobile with `sm:hidden` hint, `Tabs` `variant="pill"` + collapsible add-ons, accessible Google rating (`sr-only` `"Rating 5,0 dari 5"`).
- Removed unused `inertia/components/atoms/stars.tsx`.
- Updated test selectors/text where changed by prompt: `landing_pricing.spec.ts`, `opening_hours_flow.spec.ts` (open-now assertions moved to footer), `maps_flow.spec.ts`, `guest_journey.spec.ts`, `services_flow.spec.ts`, `keyboard_pass.spec.ts` (Tab from selected tab focuses the add-ons toggle button inside `tabpanel`).

---

## Stop 2 fix

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Stop 2 fix screenshots (`/` at 360/1440 px, `/syarat` at 360 px) & axe | PASS | `M13_PHASE=fix M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop2-fix-screenshots -- node ace test browser --files tests/browser/m13_stop2_landing.spec.ts` | see below |
| Landing tests (`landing_pricing`, `opening_hours_flow`, `maps_flow`, `services_flow`, `guest_journey`, `keyboard_pass`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix-landing-tests-v2 -- sh -c '...'` | see below |
| Look and feel (`look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility on every page (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M13 stop2-fix-check -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for `stop2-fix-screenshots` (`tmp/evidence/M13/logs/stop2-fix-screenshots.log`):

```text
  ✔ landing (/) and /syarat render without overflow at 360 and 1440 (7s)
❯ Reverted 20 migrations (103 ms)

 PASSED 

Tests  1 passed (1)
 Time  7s

exit 0
```

Excerpt for `stop2-fix-look` (`tmp/evidence/M13/logs/stop2-fix-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (491.29ms)
❯ Reverted 20 migrations (97 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop2-fix-axe` (`tmp/evidence/M13/logs/stop2-fix-axe.log`):

```text
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (328.18ms)
❯ Reverted 20 migrations (90 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

### Screens (Stop 2 fix)

- `/` at 360 px (fix): mobile navbar with logo + `Masuk` only, stacked hero CTA + rating, full-width blue area band, swipe carousels with `aspect-4/5` inset-panel item cards, dark block, `Layanan & harga` on `bg-background` with white card and primary link add-on toggle, `Kata pelanggan` on `bg-card`, `Pertanyaan umum` on `bg-background`, blue `FinalCta`, white footer with 2-col `Jam buka` box (`tmp/evidence/M13/screenshots/m13-stop2-fix-landing-360.png`)
- `/` at 1440 px (fix): desktop navbar, 1-row hero CTA + rating, full-width blue area band, 3-col `aspect-4/5` inset-panel item cards, 4-col dark block, `Layanan & harga` on `bg-background` with white card + primary link add-on toggle, `Kata pelanggan` on `bg-card` with 3 reviews in 1 row, `Pertanyaan umum` on `bg-background`, blue `FinalCta` on `bg-background`, white footer with 2-col `Jam buka` box (`tmp/evidence/M13/screenshots/m13-stop2-fix-landing-1440.png`)
- `/syarat` at 360 px (fix): legal page with mobile navbar (logo + `Masuk`) and updated footer (`tmp/evidence/M13/screenshots/m13-stop2-fix-syarat-360.png`)

### Remaining differences vs design files

- **Area band**: live site shows the one-line `role="status"` hint below the pill input (`Ketik nama kecamatan...`) required by `GUEST-1` / `D100` for accessibility; mockup omits it.
- **Kata pelanggan**: desktop shows 3 real reviews from `GOOGLE_REVIEWS` (including emoji in Totoro's review); phone carousel keeps all 6 reviews.
- **Pertanyaan umum**: keeps the lead line, `"Tanya lewat WhatsApp →"` link, and all 9 questions from the codebase; mockup shows 6 questions without the lead/WhatsApp link.
- **Footer**: keeps the Wikimedia Commons photo credit line required by `GUEST-1` and the open-now status line below the `Jam buka` box.

---

## Stop 2 fix2

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Stop 2 fix2 screenshots (`/` at 360/1440 px, `/syarat` at 360 px) & axe | PASS | `M13_PHASE=fix2 M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop2-fix2-screenshots -- node ace test browser --files tests/browser/m13_stop2_landing.spec.ts` | see below |
| Affected unit/functional/browser tests (`opening_hours`, `opening_hours_flow`, `maps_flow`, `guest_journey`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix2-tests -- sh -c '...'` | see below |
| Look and feel (`look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix2-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility on every page (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix2-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M13 stop2-fix2-check -- sh -c 'npm run check && npm run knip'` | see below |
| D147 recorded for structured `weeklyHours()` rows | decision recorded | `docs/ARCHITECTURE.md` §7 (D147) | — |

Excerpt for `stop2-fix2-screenshots` (`tmp/evidence/M13/logs/stop2-fix2-screenshots.log`):

```text
[ success ] Truncated tables successfully
  ✔ landing (/) and /syarat render without overflow at 360 and 1440 (7s)
❯ Reverted 20 migrations (104 ms)

 PASSED 

Tests  1 passed (1)
 Time  7s

exit 0
```

Excerpt for `stop2-fix2-look` (`tmp/evidence/M13/logs/stop2-fix2-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (534.53ms)
❯ Reverted 20 migrations (209 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop2-fix2-axe` (`tmp/evidence/M13/logs/stop2-fix2-axe.log`):

```text
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (335.36ms)
❯ Reverted 20 migrations (99 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

### Screens (Stop 2 fix2)

- `/` at 360 px (fix2): compact blue area band with white-ring pill input and `sr-only` idle hint, stacked vertical inset panel on mobile item cards, 2-col `Jam buka` box from structured `weeklyHours()` rows, dynamic copyright year (`tmp/evidence/M13/screenshots/m13-stop2-fix2-landing-360.png`)
- `/` at 1440 px (fix2): compact blue area band (`text-xl sm:text-2xl` heading, white-ring pill input, `sr-only` idle hint), 3-col item cards with side-by-side inset panel, 2-col `Jam buka` box, dynamic copyright year (`tmp/evidence/M13/screenshots/m13-stop2-fix2-landing-1440.png`)
- `/syarat` at 360 px (fix2): legal page with `Kontak` joining structured `weeklyHours()` rows and updated footer (`tmp/evidence/M13/screenshots/m13-stop2-fix2-syarat-360.png`)

### Code tour & decisions (Stop 2 fix2)

- **D147**: `app/helpers/opening_hours.ts` (`weeklyHours()`) now returns `{ days, hours }[]` with `'Libur'` and spaced en dashes; `site_footer.tsx` renders the rows directly and uses `new Date().getFullYear()` for the copyright year; `inertia/pages/legal/terms.tsx` joins the rows; `tests/unit/opening_hours.spec.ts` and `tests/functional/opening_hours.spec.ts` updated.
- `inertia/components/organisms/landing/area_band.tsx`, `inertia/components/molecules/area_check_form.tsx`: compact `py-8 sm:py-10` band, white-ring pill input, `sr-only` idle hint until 3+ characters are typed.
- `inertia/components/organisms/landing/laundry_items.tsx`: mobile (`< sm`) inset panel stacks name, description, and tag vertically.

---

## Stop 2 fix3 (area pill, footer hours box, open-now removal)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Area pill measurements & element screenshots (`#cek-area`, `footer`) at 360/1440 px | PASS | `M13_PHASE=fix3 M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop2-fix3-measure -- node ace test browser --files tests/browser/m13_stop2_landing.spec.ts` | see below |
| Affected unit/functional/browser tests (`opening_hours`, `opening_hours_flow`, `maps_flow`, `guest_journey`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix3-tests -- sh -c '...'` | see below |
| Look and feel (`look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix3-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility on every page (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop2-fix3-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M13 stop2-fix3-check -- sh -c 'npm run check && npm run knip'` | see below |

Measured `getBoundingClientRect` metrics (`tmp/evidence/M13/logs/stop2-fix3-measure.log`):

```text
AREA_PILL_METRICS {"width":360,"pillHeight":56,"inputTextStartFromPillLeft":20,"btnRightGapFromPillRight":6,"btnHeight":44}
AREA_PILL_METRICS {"width":1440,"pillHeight":56,"inputTextStartFromPillLeft":20,"btnRightGapFromPillRight":6,"btnHeight":44}
```

Excerpt for `stop2-fix3-look` (`tmp/evidence/M13/logs/stop2-fix3-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (372.4ms)
❯ Reverted 20 migrations (97 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop2-fix3-axe` (`tmp/evidence/M13/logs/stop2-fix3-axe.log`):

```text
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (333.4ms)
❯ Reverted 20 migrations (92 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

### Screens (Stop 2 fix3)

- `#cek-area` at 360 px: borderless white pill (`56px` tall), `20px` left text start, dark `Cek` button (`44px` tall, `6px` right gap) (`tmp/evidence/M13/screenshots/m13-stop2-fix3-area-360.png`)
- `#cek-area` at 1440 px: 2-col blue band with borderless white pill (`56px` tall) (`tmp/evidence/M13/screenshots/m13-stop2-fix3-area-1440.png`)
- `footer` at 360 px: `Jam buka` `<dl>` box (`grid-cols-[auto_1fr]`, `Libur` in `text-muted-foreground`), no open-now status line (`tmp/evidence/M13/screenshots/m13-stop2-fix3-footer-360.png`)
- `footer` at 1440 px: `Jam buka` `<dl>` box (`grid-cols-[auto_1fr]`), hours sitting right after day labels, no open-now status line (`tmp/evidence/M13/screenshots/m13-stop2-fix3-footer-1440.png`)

### Code tour & decisions (Stop 2 fix3)

- `docs/PRD/guest.md` (`GUEST-1`), `docs/ARCHITECTURE.md` (D147): removed open-now status requirement from landing footer; `openingHours.status` prop/helper kept intact.
- `inertia/components/ui/input_group.tsx` (D146), `inertia/components/molecules/area_check_form.tsx`: added `variant="borderless"` to `InputGroup` (`gap-2 border-0 p-1.5`) and placed `Button` directly inside without `InputGroupAddon` padding.
- `inertia/components/organisms/site_footer.tsx`: `<dl className="grid grid-cols-[auto_1fr] ...">` for `Jam buka` (`dt` `text-foreground/80`, `dd` `font-semibold tabular-nums` or `text-muted-foreground` for `Libur`) and removed open-now status line.
- `tests/browser/opening_hours_flow.spec.ts`: dropped landing open-now assertion; kept weekly hours and `/admin/pengaturan/toko` assertions.
- `tests/browser/m13_stop2_landing.spec.ts`: added element screenshots and `getBoundingClientRect` measurements for `#cek-area` and `footer`.

---

## Stop 2 fix4 (footer Akun column + centered bottom row)

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Footer screenshots at 360/1440 px (`m13_stop2_landing.spec.ts`) | PASS | `M13_PHASE=fix4 M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop2-fix4-footer-v3 -- node ace test browser --files tests/browser/m13_stop2_landing.spec.ts` | `PASS exit=0` |
| `guest_journey`, `keyboard_pass`, `look.spec.ts`, `every_page_axe.spec.ts` | PASS | `stop2-fix4-tests`, `stop2-fix4-look`, `stop2-fix4-axe` | `PASS exit=0` |

- `footer` at 360 px (fix4): `Masuk tim Umima` under `Akun` column, centered copyright in bottom row (`tmp/evidence/M13/screenshots/m13-stop2-fix4-footer-360.png`)
- `footer` at 1440 px (fix4): `Masuk tim Umima` under `Akun` column, centered copyright in bottom row (`tmp/evidence/M13/screenshots/m13-stop2-fix4-footer-1440.png`)

---

## Stop 3: Legal, Auth, and Error Pages

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Legal, auth (including `/verifikasi` & `/kata-sandi-baru` via flow), unlock, and 404/500 at 360/1440 px & axe | PASS | `M13_PHASE=after M13_CAPTURE=1 EVIDENCE_MILESTONE=M13 node scripts/evidence_run.ts M13 stop3-after-v2 -- node ace test browser --files tests/browser/m13_stop3_guest.spec.ts` | see below |
| Affected tests (`auth_flow`, `guest_journey`, `keyboard_pass`) | PASS | `node scripts/evidence_run.ts M13 stop3-tests -- sh -c '...'` | see below |
| Look and feel (`look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop3-look -- node ace test browser --files tests/browser/look.spec.ts` | see below |
| Accessibility on every page (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop3-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` | PASS | `node scripts/evidence_run.ts M13 stop3-check -- sh -c 'npm run check && npm run knip'` | see below |

Excerpt for `stop3-after-v2` (`tmp/evidence/M13/logs/stop3-after-v2.log`):

```text
[ success ] Truncated tables successfully
  ✔ legal, auth (including /verifikasi and /kata-sandi-baru via flow), unlock, and error pages render cleanly at 360 and 1440 (17s)
❯ Reverted 20 migrations (97 ms)

 PASSED 

Tests  1 passed (1)
 Time  17s

exit 0
```

Excerpt for `stop3-look` (`tmp/evidence/M13/logs/stop3-look.log`):

```text
  ✔ authenticated page /admin/layanan does not scroll sideways at 360 px (1s)
  ✔ the before and after slider moves with the keyboard (442.65ms)
❯ Reverted 20 migrations (102 ms)

 PASSED 

Tests  52 passed (52)
 Time  1m

exit 0
```

Excerpt for `stop3-axe` (`tmp/evidence/M13/logs/stop3-axe.log`):

```text
[ success ] Truncated tables successfully
  ✔ every page route of start/routes.ts was checked (338.86ms)
❯ Reverted 20 migrations (95 ms)

 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

### Screens (Stop 3)

Before (`m13-stop3-before-*.png`) and after (`m13-stop3-after-*.png`) at 360 and 1440 px:

- `/syarat`, `/privasi` (360, 1440): `PublicLayout` with `max-w-180`, pill switcher (`Syarat layanan | Kebijakan privasi`), centered header, justified body, `Kontak` card, footer with `Dibuat oleh r3p.dev` (`tmp/evidence/M13/screenshots/m13-stop3-after-syarat-360.png`, `1440.png`, `privasi-360.png`, `1440.png`)
- `/masuk`, `/staf/masuk`, `/daftar`, `/verifikasi`, `/lupa-kata-sandi`, `/kata-sandi-baru`, `/pesanan/:id` unlock (360, 1440): `AuthLayout` with `bg-sidebar` `basis-[48%]` panel on `lg:` and `max-w-110` form column, `+62` phone input, `"Lihat"` password toggle, 6-box `h-15` OTP input, `Alert` when WhatsApp is off, centered `"Kembali ke beranda"` (`tmp/evidence/M13/screenshots/m13-stop3-after-{masuk,staf-masuk,daftar,verifikasi,lupa-kata-sandi,kata-sandi-baru,pesanan-unlock}-{360,1440}.png`)
- `/_preview/404`, `/_preview/500` (360, 1440): `Empty` pattern on `bg-background` with `size-12 rounded-full bg-accent text-primary` icon, `h1`, description, and `Kembali ke beranda` button (`tmp/evidence/M13/screenshots/m13-stop3-after-{404,500}-{360,1440}.png`)

### Remaining differences vs design files

- **Legal**: `/syarat` keeps unnumbered `h2` headings from existing copy (prompt: "The text stays as it is"); `Kontak` card uses real store WhatsApp/hours formatting.
- **Auth**: dashed `Pratinjau` strip omitted (design-only tool). `Nama lengkap` uses `rounded-xl` `Input` per Stop 1 (`input` primitive) while `+62` and password `InputGroup` use `rounded-full` per Stop 1 (`input_group` primitive). Password toggle `aria-label` is `"Lihat — tampilkan kata sandi"` / `"Tutup — sembunyikan kata sandi"` for WCAG `label-content-name-mismatch`. OTP page keeps the `Alert` info note and `ttlMinutes` from server props.
- **Footer**: bottom row includes centered `"Dibuat oleh r3p.dev"` per owner instruction.

---

## Stop 3 fix1 (one input shape, password icon, panel logo, screenshot specs removed)

### Checklist

| Criterion (req ID) | Status | Command | Excerpt (≤20 lines) |
| --- | --- | --- | --- |
| Sign-in, register and password toggle (`auth_flow.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop3-fix1-auth -- node ace test browser --files tests/browser/auth_flow.spec.ts` | see below |
| `/masuk`, `/daftar` at 360/1440 px; staff inspection and owner settings at 360 px | PASS | `stop3-fix1-screenshots` (a temporary edit of `m13_stop1_ui.spec.ts`, deleted afterwards) | Screens below |
| Customer address form at 360 px | PASS | `stop3-fix1-address-screenshot` (same temporary spec) | Screens below |
| Accessibility on every page at 360/1440 px (`every_page_axe.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop3-fix1-axe -- node ace test browser --files tests/browser/journeys/every_page_axe.spec.ts` | see below |
| Full `npm run check && npm run knip` (includes all of `look.spec.ts`) | PASS | `node scripts/evidence_run.ts M13 stop3-fix1-check -- sh -c 'npm run check && npm run knip'` | see below |
| One input shape | decision recorded | `docs/ARCHITECTURE.md` §7 (D146), `docs/CONVENTIONS.md` §9.3 | — |

`look.spec.ts` filtered to the auth URLs is **NOT RUN**: log `stop3-fix1-look-auth` exited 0 but says `NO TESTS EXECUTED` (the `--tests` filter did not match the expanded dataset titles), so it proves nothing. The whole file ran in `stop3-fix1-check` instead.

Excerpt for `stop3-fix1-auth` (`tmp/evidence/M13/logs/stop3-fix1-auth.log`):

```text
 PASSED 

Tests  9 passed (9)
 Time  44s

exit 0
```

Excerpt for `stop3-fix1-axe` (`tmp/evidence/M13/logs/stop3-fix1-axe.log`):

```text
 PASSED 

Tests  5 passed (5)
 Time  3m

exit 0
```

Excerpt for `stop3-fix1-check` (`tmp/evidence/M13/logs/stop3-fix1-check.log`):

```text
> umimaclean@1.0.0 check
> node scripts/check.ts

ok   lint (44s)
ok   typecheck (15s)
ok   test (781s)

> umimaclean@1.0.0 knip
> knip

Configuration hints (2)
database/schema.ts  Remove from knip.json → ignore (no issues)                               
.css                Compiled extension excluded by knip.json → project (imports not followed)

exit 0
```

### Screens (Stop 3 fix1)

- `/masuk` at 360 px: pill phone and password inputs, eye icon inside the pill on the right (`tmp/evidence/M13/screenshots/m13-stop3-fix1-masuk-360.png`)
- `/masuk` at 1440 px: white logo directly on the dark panel, no box; same pill inputs (`tmp/evidence/M13/screenshots/m13-stop3-fix1-masuk-1440.png`)
- `/daftar` at 360 px: name, phone and both password fields share one pill shape (`tmp/evidence/M13/screenshots/m13-stop3-fix1-daftar-360.png`)
- `/daftar` at 1440 px: same form next to the dark panel with the white logo (`tmp/evidence/M13/screenshots/m13-stop3-fix1-daftar-1440.png`)
- `/profil/alamat/:id/ubah` at 360 px: pill inputs, street textarea `rounded-3xl`; the map is grey because map tiles are not loaded in tests (`tmp/evidence/M13/screenshots/m13-stop3-fix1-form-customer-address-edit-360.png`)
- `/profil/alamat/baru` at 360 px: redirected to the address list with the "Maksimal 3 alamat" toast, because the demo customer already has three; replaced by the edit form above (`tmp/evidence/M13/screenshots/m13-stop3-fix1-form-customer-address-360.png`)
- `/staf/proses/:id/periksa` at 360 px: item name, size and condition note as pill inputs (`tmp/evidence/M13/screenshots/m13-stop3-fix1-form-staff-inspection-360.png`)
- `/admin/pengaturan/toko` at 360 px: store profile, opening hours and closure date fields as pills, address textarea `rounded-3xl`, no overflow (`tmp/evidence/M13/screenshots/m13-stop3-fix1-form-owner-settings-360.png`)

### Code tour & decisions (Stop 3 fix1)

- `inertia/components/ui/{input,input_group,combobox,textarea}.tsx`: `h-12 rounded-full`, text 18 px from the left; `Textarea` is the exception (`rounded-3xl px-4.5 py-3`).
- `inertia/components/ui/native_select.tsx` (new, from shadcn's native select, no new package): replaces three `<select>` elements with three different styles in `customer/orders/create.tsx`, `admin/services.tsx`, `admin/reports.tsx`.
- `inertia/components/molecules/time_fields.tsx`: date and time fields in the same shape.
- Pages and `form_field.tsx`, `profile_forms.tsx`, `closure_card.tsx`: height overrides on inputs removed; search icons moved to 18 px with the text after them; buttons next to a search or date input are `h-12` to line up; the walk-in quantity input is `w-20` so the pill padding leaves room for two digits.
- `inertia/components/molecules/password_input.tsx`: `IconEye` / `IconEyeOff` button, `Tampilkan kata sandi` / `Sembunyikan kata sandi`, `aria-pressed`. This replaces the text toggle described in Stop 3.
- `inertia/components/organisms/auth_brand_panel.tsx`: white `h-9` logo linking home, `focus-visible:ring-sidebar-ring`.

### Tests removed

All three existed to take screenshots and check overflow; none was kept.

- `m13_stop1_ui.spec.ts`: its only behavior check, the staff menu sheet (D130), is already in `m10b_stop1_flow.spec.ts`.
- `m13_stop2_landing.spec.ts`: overflow and axe on `/` and `/syarat` are in `look.spec.ts`.
- `m13_stop3_guest.spec.ts`: axe on these pages, including `/verifikasi` and `/kata-sandi-baru`, is in `every_page_axe.spec.ts`; overflow on the directly reachable ones is in `look.spec.ts`.

The commands in the earlier sections that name these files no longer run from this commit on.

### Known limitations (Stop 3 fix1)

- No test checks horizontal overflow at 360 px on `/verifikasi`, `/kata-sandi-baru`, the `/pesanan/:id` unlock page or `/admin/pesanan` any more.
- Left as they are: the six OTP boxes (`rounded-xl`), `number_stepper.tsx` (a stepper, not a text field) and the borderless area-check pill on the landing page (56 px, approved in Stop 2 fix3).
- The select, reports, services and walk-in screens were changed but not captured in this stop.
