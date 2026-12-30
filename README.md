# PyPI Analytics

A frontend-only PyPI download analytics site. It explores the full ClickPy history from 2016 to today with richer breakdowns, version adoption, package comparisons, and shareable view links — no backend, no server runtime, no database.

> This is an independent project. It is not affiliated with, sponsored by, or endorsed by ClickHouse, Inc. or the Python Software Foundation.

## Data & credit

- **Download statistics** come from [ClickHouse's public ClickPy dataset](https://clickpy.clickhouse.com/) (database `pypi` on the public ClickHouse SQL Playground at `sql-clickhouse.clickhouse.com`, read-only `demo` user), sourced from PyPI's public BigQuery export. The dataset is refreshed daily.
- **Package metadata and release dates** come from the [PyPI JSON API](https://pypi.org/).
- **World map geometry** is derived from [Natural Earth](https://www.naturalearthdata.com/) 1:110m admin-0 countries (public domain), bundled at `static/geo/world-countries.geo.json`.
- Attribution is shown on the landing page, in the footer, and in the in-app **About data** dialog.

### Reading the numbers

- Coverage: **2016-01-22 → latest completed day** (daily granularity only; no hourly data). Each package page shows a “Data as of” date from the dataset.
- Project names are normalized per PEP 503 (lowercase, runs of `-`, `_`, `.` become a single `-`).
- **2026-08-24 counting change**: PyPI stopped counting metadata and signature requests as downloads. Totals after that date are lower and more accurate; comparisons across the change are discontinuous. Charts annotate this date.
- Dataset totals follow the ClickPy default and **include mirror installs** such as `bandersnatch`.
- Country attribution is IP-derived; downloads with unknown origin are grouped as “Unknown”.
- Shareable links are **query-state snapshots**: they reopen the same packages, range, and controls against the latest daily data; they do not freeze numbers.

## Features

- **Search & routing**: debounced autocomplete over ClickPy project totals, direct package opening, `/packages/<name>` routes, recently viewed packages in `localStorage`.
- **Package overview**: PyPI metadata, latest release, KPIs for last day / 7 days / 30 days / all-time / range average per day / prior-period change.
- **Full-history time series**: 30D, 90D, 6M, 1Y, 3Y, 5Y, All presets plus custom date ranges; daily/weekly/monthly buckets; linear/log scale; zoomable ECharts line chart; toggleable release markers.
- **Six breakdowns**: Python minor version, operating system, installer, file type, package version, and country (top-N bars plus a world choropleth map).
- **Version adoption**: stacked area chart of the top 5/8/10 versions plus an Other band over the selected range.
- **Comparison**: overlay up to four packages in raw downloads or indexed mode (first bucket = 100), with a side-by-side metrics table.
- **Shareable snapshot links**: packages, range, granularity, scale, markers, comparison mode, top versions, and country view are encoded in the URL; copy with one click.
- **Dark-first bespoke analytics theme** with light mode and responsive layout.
- **Optional Plausible analytics**: off by default; enabled only when a Plausible script URL is configured at build time.
- **Good citizenship**: IndexedDB caching with a daily-aware TTL, deduplicated in-flight requests, debounced search, aborted stale requests, at most three concurrent read-only ClickHouse queries, no scraping or bulk export, and clear error + retry states.

## Architecture

There is no backend. The browser is the entire application:

- SvelteKit static SPA (SSR disabled, `404.html` fallback) using Svelte 5 runes.
- A typed SQL builder produces parameterized, read-only ClickHouse `SELECT` queries (values bound through `param_*` HTTP parameters; package names normalized and validated before use, and never interpolated into SQL).
- TanStack Svelte Query manages in-memory deduplication/retries/staleness; `idb` persists responses in IndexedDB with metadata and payloads in separate object stores.
- The PyPI JSON API supplies metadata and release dates.
- ECharts (tree-shaken via `echarts/core`) renders all charts, including the lazy-loaded world map.

```text
src/
  routes/
    +layout.svelte, +layout.ts       app shell, providers, dark/light theme
    +page.svelte                     landing page
    packages/[name]/+page.svelte     package dashboard
  lib/
    clickhouse.ts                    fetch client, concurrency cap, errors
    cache.ts                         IndexedDB cache + cache keys
    sql.ts                           parameterized SQL builders
    queries.ts                       cached API query functions
    data.svelte.ts                   TanStack Query hooks
    pypi.ts                          PyPI metadata API + mapping
    dates.ts                         presets, custom ranges, bucketing, row-cap coarsening
    url-state.ts                     shareable URL state codec
    aggregate.ts                     series alignment, indexed mode, Other bands
    components/                      UI and chart components
    charts/register.ts               tree-shaken ECharts registration
    world-map.ts                     lazy world GeoJSON loader
    plausible.ts                     optional Plausible script injection
  env.ts                             typed SvelteKit env config (optional Plausible URL)
static/
  geo/world-countries.geo.json       bundled world map (Natural Earth)
tests/
  app.e2e.ts                         Playwright E2E with deterministic API mocks
  helpers/mock-api.ts                ClickHouse/PyPI route stubs
.github/
  workflows/deploy.yml               GitHub Pages build + deploy
  dependabot.yml                     monthly GitHub Actions updates
```

## Tech stack

Versions are pinned in `package.json` / `pnpm-lock.yaml`:

- Svelte 5 + SvelteKit 3 + `@sveltejs/adapter-static` (Vite 8), TypeScript
- Tailwind CSS 4 with custom CSS custom-property tokens
- `bits-ui` for accessible combobox and dialog primitives
- Apache ECharts 6 (tree-shaken)
- `@tanstack/svelte-query` 6, `idb` 8, `date-fns` 4
- Vitest for unit tests, Playwright for end-to-end tests
- pnpm 12 (`packageManager` pinned in `package.json`)

## Local development

Prerequisites: Node.js 26+ and pnpm 12.

```bash
pnpm install
pnpm dev          # local dev server
pnpm build        # static production build in build/
pnpm preview      # preview the static build
```

Other scripts:

```bash
pnpm check        # svelte-kit sync + svelte-check
pnpm lint         # prettier --check + eslint
pnpm format       # prettier --write
pnpm test:unit    # Vitest unit tests
pnpm test:e2e     # Playwright E2E (starts a local preview server)
```

Playwright's Chromium browser can be installed with `pnpm exec playwright install chromium`.

### Environment

This is a static site with no secrets. Optional build-time settings:

- `BASE_PATH` — base path for static hosting under a repository path (e.g. `/pypi_analytics`). Local development uses no base path.
- `PLAUSIBLE_SCRIPT_URL` — optional Plausible Analytics per-site script URL. Leave unset/empty (the default) to disable analytics completely.

## Optional analytics (Plausible)

Plausible is **disabled by default**: no analytics script or network request is created unless `PLAUSIBLE_SCRIPT_URL` is non-empty at build time.

1. In Plausible, open **Site settings → General → Tracking → Site installation** and copy your site's unique script URL. The current snippet looks like `https://plausible.io/js/pa-XXXXXXXXX.js`; the site identifier is the per-site file path (there is no separate `data-domain` value in Plausible's current snippet).
2. For GitHub Pages builds, add a repository **Actions variable** (not a secret — it is public in the built HTML):
   - Name: `PLAUSIBLE_SCRIPT_URL`
   - Value: `https://plausible.io/js/pa-XXXXXXXXX.js` (or a root-relative first-party/proxied path such as `/js/plausible.js`)
3. `.github/workflows/deploy.yml` passes `${{ vars.PLAUSIBLE_SCRIPT_URL }}` into the build as the `PLAUSIBLE_SCRIPT_URL` environment variable. If the variable is unset — including in forks — the build leaves analytics disabled, so forks never report to the upstream owner's Plausible site. Fork maintainers can set their own variable to enable their own Plausible site.

For local testing, set `PLAUSIBLE_SCRIPT_URL` in `.env.local` (see `.env.example`) or in your shell; Plausible ignores localhost by default. The injected snippet is Plausible's current snippet: an async per-site script plus the `plausible.init()` queue; page changes in this SPA are tracked automatically through the History API.

## Deployment status

`.github/workflows/deploy.yml` builds the static site and deploys it to GitHub Pages using GitHub's official Pages actions, pinned to commit SHAs. Repository: [tedivm/pypi_analytics](https://github.com/tedivm/pypi_analytics) · Site: [tedivm.github.io/pypi_analytics](https://tedivm.github.io/pypi_analytics/)

One-time repository setup:

- Settings → Pages → Source: **GitHub Actions**
- Optional variable: `PLAUSIBLE_SCRIPT_URL` (see above)

The static adapter uses `fallback: '404.html'` and base-path-aware links/assets (`$app/paths` `resolve` and `asset`).

## Limitations

- Shared public ClickHouse demo endpoint: no SLA; the site shows a friendly error and retry rather than hammering it.
- Daily granularity only; no hourly statistics.
- 10,000-row / 10 MB result caps on the public endpoint; the UI coarsens granularity automatically when needed and bounds all queries.
- Mirror traffic is included (dataset default); no mirror toggle.
- No leaderboards, global stats homepage, CSV/PNG export, accounts, or watchlists.
- Releases with no uploaded files are omitted from release markers and release counts.
