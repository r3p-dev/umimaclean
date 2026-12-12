# Dependencies

Every package, container image and data tool this project uses, and why. **Exact versions live in `package.json` / `package-lock.json` and in the container setup**, not here, so this file doesn't go stale.

Rules (`docs/CONVENTIONS.md` §14):

- Add nothing that isn't listed here. To add something, list it with its purpose and **why AdonisJS, its official packages or the platform are not enough**, in the same change.
- Only stable, actively maintained packages. Check before adding that the version you pick isn't deprecated.
- When something is removed, remove it here too.

## 1. Installed

### Runtime

| Package | Purpose |
| --- | --- |
| `@adonisjs/core` | Framework core: container, HTTP server, config, ace |
| `@adonisjs/auth` | Session guard and remember-me tokens |
| `@adonisjs/bouncer` | Authorization policies and abilities, since M2a |
| `@adonisjs/limiter` | Rate limits (database store, ACC-2), since M2b |
| `@adonisjs/lucid` | ORM, migrations, seeders |
| `@adonisjs/session` | Sessions (database store) |
| `@adonisjs/shield` | CSRF and security headers |
| `@adonisjs/cors` | CORS (kept closed: same-origin app) |
| `@adonisjs/static` | Static files from `public/` |
| `@adonisjs/transmit`, `@adonisjs/transmit-client` | Live updates over SSE (payment status on `/pesanan/:id/bayar`, M8; order/queue updates, M11), since M8 |
| `@adonisjs/vite` | Vite integration |
| `@adonisjs/inertia`, `@inertiajs/core`, `@inertiajs/react` | Inertia server adapter and React client |
| `@tuyau/core` | Typed route helpers for the frontend |
| `@vinejs/vine` | Validation |
| `edge.js` | The single root HTML template for Inertia |
| `pg` | PostgreSQL driver |
| `luxon` | Dates and time zones (used by Lucid) |
| `react`, `react-dom` | UI |
| `reflect-metadata` | Decorator metadata for the container |
| `sonner` | Toasts (also what shadcn's toast component uses) |
| `react-aria-components` | Accessible primitives under the shadcn components (React Aria base), since M1b |
| `class-variance-authority`, `cn` | Installed by the shadcn CLI for the `aria-vega` style: component variants, and class merging (`cn`, by shadcn, replaces clsx + tailwind-merge), since M1b |
| `@tabler/icons-react` | Icons (CONVENTIONS §9), since M1b |
| `@fontsource-variable/instrument-sans` | The design's typeface, self-hosted (no font CDN), since M1b |
| `embla-carousel-react` | Carousel engine powering the official shadcn Carousel component (`inertia/components/ui/carousel.tsx`) |
| `proxy-addr` | Compiles the trusted proxy list for `http.trustProxy` in `config/app.ts` (`docs/ARCHITECTURE.md` §1.2 rule 1, D65); AdonisJS's string option takes one address only. Already used by `@adonisjs/http-server`, since M2c |
| `maplibre-gl` | Map UI (WebGL vector maps, BSD-3-Clause), loaded only by the map component on pages with a map (MAP-2, NFR-3), since M4a |
| `@internationalized/date` | Date and time values (`Time`, `CalendarDateTime`) for the React Aria time and date-time fields of the opening hours (D103). Already installed by `react-aria-components` at the same version; listed directly because the app imports it, since M4a-fix2 |
| `pmtiles`, `@protomaps/basemaps` | Read the self-hosted PMTiles file in MapLibre (`pmtiles` protocol) and give its base map layers (`layers()`, flavor `light`; Styles 5 go with the Tiles 4 file, D96), since M4a |
| `qrcode` | Render Belibayar's `qr_content` EMV string as a QR image in `/pesanan/:id/bayar` (`CUST-10`); neither the browser platform nor AdonisJS includes an ISO 18004 QR encoder, since M8 |
| `write-excel-file` | Generate `.xlsx` workbooks on the server for owner table exports (`OWN-12`); MIT-licensed, zero advisories, neither Node.js nor AdonisJS includes an Excel writer, since M10b |

### Development

| Package | Purpose |
| --- | --- |
| `@adonisjs/assembler`, `hot-hook`, `@poppinss/ts-exec` | Dev server, build, hot reload, TypeScript execution |
| `@adonisjs/eslint-config`, `eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks` | Linting, including the type-aware `@typescript-eslint/no-deprecated` rule (on since M1a) from `typescript-eslint`, which `@adonisjs/eslint-config` already depends on |
| `@adonisjs/prettier-config`, `prettier` | Formatting |
| `@adonisjs/tsconfig`, `typescript` | Type checking |
| `@japa/runner`, `@japa/assert`, `@japa/plugin-adonisjs`, `@japa/api-client`, `@japa/browser-client` | Unit, functional and browser tests |
| `vite`, `@vitejs/plugin-react` | Frontend build |
| `pino-pretty`, `youch` | Readable logs and error pages in development |
| `tailwindcss`, `@tailwindcss/vite` | Styling (Tailwind v4), since M1b |
| `shadcn` | The CLI that generates `inertia/components/ui/`, and its base stylesheet `shadcn/tailwind.css` imported by `app.css`, since M1b |
| `tw-animate-css` | Enter and exit animations of the shadcn components, imported by `app.css`, since M1b |
| `eslint-plugin-tailwind-canonical-classes` | ESLint rule enforcing canonical Tailwind v4 class names across Inertia TSX components |
| `@axe-core/playwright` | Accessibility checks (WCAG 2.1 A and AA rules of axe-core, by Deque, MPL-2.0) on every page a milestone touches, in the browser tests, since M1c |
| `knip` | Unused files, exports and dependencies audit (`npm run knip`, configured in `knip.json`), since M5b |
| `@types/luxon`, `@types/node`, `@types/pg`, `@types/proxy-addr`, `@types/qrcode`, `@types/react`, `@types/react-dom` | Types |

## 2. Approved to add

Add each in the milestone shown, after checking its current version and docs.

| Package | Purpose | Milestone |
| --- | --- | --- |
| `playwright` (dev; `@japa/browser-client` already brings it, so it is added directly only if a script needs a pinned version) | Browser engine for `@japa/browser-client` and screenshots | M1b |

Removed in M1b: `lucide-react` (icons are Tabler only). `next-themes`, which the shadcn CLI adds with the toast component, is not kept: the app has one light theme (`docs/ARCHITECTURE.md` D27).

## 3. Container images (rootless Podman)

Pinned in M0. The full reference (tag **and** digest) lives where the image is used (`compose.yaml`, `maps/Containerfile`, the upgrade runbook in `docs/ARCHITECTURE.md` §6.1); this table records the tag and why it was chosen. Checked on 2026-11-13.

| Image | Tag | Purpose | Why this tag |
| --- | --- | --- | --- |
| `docker.io/postgis/postgis` (official PostGIS image) | `18-3.7` (PostgreSQL 18.7, PostGIS 3.7.0; `18-3.6` until M12 stop 3, D3) | The production database (`deploy/umimaclean-postgres.container`), the version the shared development server must run (`docs/ARCHITECTURE.md` §6.1, D17), and the `psql` and `pg-client` tools in `compose.yaml`; the hand-run deployment pulls it from Docker Hub by digest (D93, D144) | PostgreSQL 18 is the current major version (supported until November 2030). PostGIS 3.7.0 was published days before M0; 3.6 is the mature line and still receives fixes (D3). The tag moves with patch releases, so the digest pins the exact build |
| `ghcr.io/project-osrm/osrm-backend` (official OSRM image) | `v26.11.0-debian` | Routing: `osrm-extract`, `osrm-contract` (`compose.yaml` service `osrm-build`) and `osrm-routed` (service `osrm`) | The project publishes its images on GHCR; the Docker Hub repository `osrm/osrm-backend` was last updated in 2021 (v5.25.0). v26.11.0 (2026-11-01) is the latest release. The routing files only load in the version that built them, so both services use one reference. No official motorbike profile exists: `maps/motorbike.lua` is ours, documented in its header |
| `docker.io/library/debian` | `trixie-20261104-slim` | Base of the map tools image (`maps/Containerfile`, service `map-tools`): `osmium-tool` 1.18.0 from trixie, `osm2pgsql` 2.3.1 from trixie-backports | Neither tool has an official container image. Debian packages them (Debian GIS team); a dated tag makes the build repeatable |
| `docker.io/library/node` (official) | `24.24.0-trixie-slim` | Build and runtime stages of the production image (`Containerfile`) | Node 24 LTS, the version development and every test run used; Debian trixie like the other images (D142) |
| `docker.io/cloudflare/cloudflared` (official, Cloudflare) | `2026.12.0` | The Cloudflare tunnel in the production pod (`deploy/umimaclean-cloudflared.container`) | Latest release on 2026-12-12; runs as a non-root user; no port is published (D144) |
| `docker.io/protomaps/go-pmtiles` (official, Protomaps) | `v1.31.2` | `pmtiles extract` / `pmtiles show` for the PMTiles base map (service `pmtiles`) | Latest release (2026-07-22) |
| `mcr.microsoft.com/playwright` (official, Microsoft) | `v1.65.0-noble` | WebKit screenshots for the evidence (iOS Safari engine): Playwright's WebKit needs system libraries its installer can only add on Debian/Ubuntu hosts, so it runs in this image with the repository mounted, `--network host` against the dev server | Same version as the `playwright` package `@japa/browser-client` brings (1.65.0), so the repository's `node_modules` drive the browsers in the image; pinned by digest |

## 4. Data tools, datasets and images

Tools run from the images above, so nothing is installed on the host except Podman. Commands, sizes and timings: `docs/ARCHITECTURE.md` §6. Data files are never committed (`.gitignore`: `/storage`, `/public/tiles`).

| Need | Tool | Data, source and license |
| --- | --- | --- |
| Download the OpenStreetMap extract | `curl` (host) | Geofabrik dated monthly snapshot of Java (D87), in use: <https://download.geofabrik.de/asia/indonesia/java-261101.osm.pbf> (899,142,920 bytes, MD5 from Geofabrik `b5a374892ed0233203a63a1d4df8d89d`, SHA-256 `a68762d6e2724c70b542872f5ba1866b7479dc5fd7a49963c0b97ac71992c296`, downloaded 2026-11-17), © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/); credit on every map linked to <https://www.openstreetmap.org/copyright> (MAP-2) |
| Clip it to the service areas | `osmium extract --polygon` (osmium-tool 1.18.0), polygon from `maps/clip_polygon.sql` + `psql` 18 | same; `maps/clip_polygon.geojson` (21,155 bytes, SHA-256 `c2d409c8a9e880cafc2069eb84b38e770bf69f8ca73cd9c7b5b278c3c59bb193`): the 64 kecamatan of `database/data/service_areas_full.geojson` plus 5 km (D88) |
| Load roads, places, kelurahan and postcodes into the `osm` schema | `osm2pgsql` 2.3.1 (flex output, `maps/osm_import.lua`) + `psql` 18 (`maps/osm_schema.sql`, `maps/osm_build.sql`) | same |
| Ship the `osm` data to production | `pg_dump` / `pg_restore` 18 (compose service `pg-client`) | the staging schema `osm_import` as `storage/osm/osm-import-YYMMDD.dump` with a `.sha256` (D89); in use: `osm-import-261101.dump`, 5,041,066 bytes, SHA-256 `5ec51758c18fa1adfed9cd936e10324f85d15c86d58b9003e699dc8d764d4669`; never committed |
| Fonts and sprites of the base map style (D96) | `git` sparse checkout (`docs/SETUP.md` Step 5) | <https://github.com/protomaps/basemaps-assets> at commit `028c18f713baecad011301ff7a69acc39bcc2ae7` (2025-10-31): `fonts/Noto Sans {Regular,Medium,Italic}` (PBF glyphs, [SIL Open Font License 1.1](https://openfontlicense.org/), `fonts/OFL.txt`), `sprites/v4/light*` (derived from tangrams/icons, MIT); copied to the git-ignored `public/tiles/fonts/` and `public/tiles/sprites/` (14 MB), never committed |
| Build the OSRM motorbike graph | `osrm-extract` + `osrm-contract` (OSRM v26.11.0), `maps/motorbike.lua` | same |
| Produce the PMTiles extract | `pmtiles extract` (go-pmtiles v1.31.2) | Protomaps Basemap daily build (tileset v4.15.2), <https://build.protomaps.com/>, data © OpenStreetMap contributors (ODbL); the attribution "© OpenStreetMap contributors" is shown on every map (MAP-2) |
| Kecamatan boundaries (committed `database/data/service_areas_full.geojson`) | `curl`, `unzip`, `mapshaper` through `npx` (not a project dependency) | "Indonesia – Subnational Administrative Boundaries" (OCHA COD-AB, data from Badan Pusat Statistik), <https://data.humdata.org/dataset/cod-ab-idn>, [CC BY-IGO 3.0](https://creativecommons.org/licenses/by/3.0/igo/); resource `idn_admin_boundaries.geojson.zip`, <https://data.humdata.org/dataset/84a1d98a-790b-4d66-9d14-bbfa48500802/resource/e1421da4-8f48-47d2-ac49-79ff5bfa4d24/download/idn_admin_boundaries.geojson.zip> (last modified on HDX 2026-06-23; 456,203,094 bytes, SHA-256 `d285a40f9fc4b726b1bda98ee833d52d23d94fe78b6a47c0a769d2e912ff0970`, downloaded 2026-11-16 and again 2026-11-17 with the same checksum). Extracted `idn_admin3.geojson` (SHA-256 `803ade4feaab704116ff9aaf6fc003a45e8d72293283ed13a50eccd8513ddf75`) processed without simplification: `npx --yes mapshaper@0.7.97 idn_admin3.geojson -filter '"ID3204,ID3273,ID3277".includes(adm2_pcode)' -each 'city = adm2_name === "Kota Bandung" ? "Kota Bandung" : (adm2_name === "Kota Cimahi" ? "Kota Cimahi" : "Kabupaten Bandung"), name = adm3_name, code = adm3_pcode' -filter-fields city,name,code -o format=geojson database/data/service_areas_full.geojson` (the output is the same on every run). Committed file: 2,253,838 bytes, SHA-256 `23fadc8c0068ebbfa884a8aaa2f5fae9d4255094e466cf56ce465e6d18a186a4` (64 kecamatan, 61,408 vertices). The data was modified (64 of 7,069 kecamatan kept, fields renamed); the credit on the maps (M4a) must say so, CC BY-IGO 3.0 §3(b). Replaces the simplified `service_areas.geojson` (D77) |
| Landing hero, "before" photo (GUEST-1) | ImageMagick 7.1 (host): `-auto-orient`, centered square crop, `-strip` (all metadata removed), resized to 640 and 1100 px, saved as WebP (quality 74) and JPEG (quality 78) → `public/images/landing/shoes-before-{640,1100}.{webp,jpg}` | "Muddy white shoes" by Pavel Ševela, 2010, Wikimedia Commons, <https://commons.wikimedia.org/wiki/File:Muddy_white_shoes.jpg> (3456 × 2592, SHA-1 `67200a489ba5cf6678ded5525d849c67726605ae`, checked on download), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Attribution required; the resized versions are shared under the same license; the author asks to be notified of use outside Wikimedia (a request, not a license condition). A pair of white sneakers covered in dried mud, seen from above on a wooden floor |
| Landing hero, "after" photo (GUEST-1) | same processing; the original carried GPS coordinates in its EXIF data, which `-strip` removed → `public/images/landing/shoes-after-{640,1100}.{webp,jpg}` | "A pair of white shoes" by JustinLiang522, 2022, Wikimedia Commons, <https://commons.wikimedia.org/wiki/File:A_pair_of_white_shoes.jpg> (3024 × 4032, SHA-1 `51f5e3e662a0da1e0baff5217bd2feb4053f7e32`, checked on download), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Attribution required; the resized versions are shared under the same license. A clean pair of white sneakers with black lining, seen from above |
| "Yang kami cuci" item photos: shoes, bag, helmet (D39) | ImageMagick 7.1 / WebP (quality 74) and JPEG (quality 78) in 360 and 720 px widths (EXIF stripped) → `public/images/landing/{shoes,bag,helmet}-{360,720}.{webp,jpg}` | Unsplash stock photos under the Unsplash License (<https://unsplash.com/license>, free use, no attribution required). Shoes: source page not recorded (black and white converse low-top sneakers); bag: source page not recorded (black backpack); helmet: source page not recorded (pink motorcycle helmet against white brick wall) |

The two photos are placeholders until the shop provides its own (GUEST-1). They show different shoes: no free-license photo pair of the same shoes before and after cleaning was found (Wikimedia Commons, Unsplash and Pexels searched on 2026-11-13). The credit line in the landing footer (`inertia/components/molecules/photo_credit.tsx`): "Foto: Pavel Ševela (CC BY-SA 3.0), JustinLiang522 (CC BY-SA 4.0), via Wikimedia Commons", each name linked to its photo's page.

## 4a. Audit and version check (M12, 2026-12-12)

`npm audit` (4 moderate, one advisory chain), and what was done:

| Finding | Path | Verdict |
| --- | --- | --- |
| `minimatch` 10.2.6: ReDoS via glob parts (GHSA-g3hv-75wg-m249) and `minimatch.escape()` mismatch (GHSA-c859-jr93-m5j4) | `write-excel-file` 4.1.10 → `archiver-node` 8.0.9 → `minimatch`, and → `readdir-glob` 3.0.0 → `minimatch` | **Not reachable.** Both advisories need an attacker-chosen glob pattern; `minimatch` is used only by `archiver-node`'s `glob()` / `directory()` and `readdir-glob`, which `write-excel-file` never calls (it zips in-memory parts). **No fix yet** within `write-excel-file` 4.x (4.1.13 still depends on `archiver-node ^8.0.9`); `npm audit fix --force` would install `write-excel-file` 4.1.1, an older release. Re-check when `write-excel-file` moves to `archiver-node` 9 |

`npm outdated`: only patch and minor updates inside the `package.json` ranges (`@tabler/icons-react`, `maplibre-gl`, `react-aria-components`, `vite`, `knip`, `eslint`, …) with no security advisory; not taken in M12, so 1.0.0 ships on the lockfile the whole suite was run on. `typescript` 7 is a major release: not taken.

Container images, re-checked with `skopeo inspect` on 2026-12-12:

| Image | Pinned | Current | Verdict |
| --- | --- | --- | --- |
| `docker.io/postgis/postgis` | `18-3.6` @ `sha256:4a43e3c3…89c4` (built 2026-10-26, PostgreSQL 18.6, PostGIS 3.6.4) | same digest for `18-3.6`; `18-3.7` @ `sha256:d15ce495…1269` (built 2026-12-07, PostgreSQL 18.7, PostGIS 3.7.0) | The `18-3.6` tag has not been rebuilt for PostgreSQL 18.7. **Bumped to `18-3.7` in M12 stop 3** (D3): `compose.yaml`, `deploy/umimaclean-postgres.container`; the owner moves the development server (`docs/SETUP.md` §5.9) |
| `ghcr.io/project-osrm/osrm-backend` | `v26.11.0-debian` @ `sha256:e1929ae2…278b` | latest release, same digest | kept |
| `docker.io/protomaps/go-pmtiles` | `v1.31.2` @ `sha256:06574f01…59d3` | latest release, same digest | kept |
| `mcr.microsoft.com/playwright` | `v1.65.0-noble` | `v1.65.1-noble` matches the installed `playwright-core` 1.65.1 | align before the next WebKit screenshots (M12 stop 2) |
| Node.js base for the app image | – | `node:24.24.0-trixie-slim` @ `sha256:dba4ec11…a6f7` (Node 24, maintenance LTS, the version development runs); Node 26 is the active LTS (`26.15.0`) | **pinned in `Containerfile`** (D142) |
| `docker.io/cloudflare/cloudflared` | – | `2026.12.0` @ `sha256:cfe98613…0254` | **pinned in `deploy/umimaclean-cloudflared.container`** (D144) |

## 5. Runtime requirements

| Requirement | Source |
| --- | --- |
| Node.js | The `engines` field in `package.json` |
| PostgreSQL 18 with PostGIS 3.7 | Production; in development a shared local server with this project's two databases (`docs/ARCHITECTURE.md` §6.1) |
| Podman (rootless) with a compose provider | OSRM and the data tools. `podman compose` runs the external provider `podman-compose` (1.6.0 on the development machine; packaged by Fedora and Debian) |
