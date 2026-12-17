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
