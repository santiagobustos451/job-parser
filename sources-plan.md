# Plan: more job sources, starting with Computrabajo (browser-driven)

Status: S0-S5 implemented and verified live (Oct 2026): a real run for one target fetched, filtered, inserted and scored Computrabajo jobs. Deviations from the text below: the page cap is `search.maxPagesPerQuery` (generic, 1-10) instead of a Computrabajo block; freshness (`hoursOld`) is applied to the card text "Hace N ..." before any detail request; `SourceContext.browser` is always present and launches lazily; the card extraction is tested with a headless Chromium (skipped when none is installed).

## Why

JobSpy covers a few boards. Computrabajo is the main board for Argentina/LatAm and is not in JobSpy. Its **search pages block scripts** (plain `fetch`, `curl`, and Playwright's headless Chromium all get `403`), but a **real, visible Chromium** loads them. The **job detail JSON is open** to plain `fetch`. This plan adds Computrabajo and, in the same move, the structure to add further sites later without touching the search pipeline.

## What was verified (exploration, Oct 2026)

All from throwaway scripts in `tmp/pw-test/` (gitignored). One small sample, not a load test.

| Check | Result |
| --- | --- |
| `curl` / `fetch` on `ar.computrabajo.com` search page | 403 |
| Playwright bundled headless Chromium | 403 |
| System Chromium (`/usr/bin/chromium`), `headless: false` | 200, cards parsed |
| Paging `?p=2`, `?p=3` (4 s apart) | 200, 20 cards each, no overlap |
| Total results | in page heading: `<h1 class="title_page"><span>65</span> Ofertas …` |
| Detail: `GET https://oferta.computrabajo.com/offer/{id}/d/j?ipo=5&iapo=1` via plain `fetch` | 200 JSON, 5 of 5; description 1.5-4.5k chars |

Card markup (search page): `article.box_offer[data-id]` -> `h2 a.js-o-link` (title, href), `a[offer-grid-article-company-url]` (company, sometimes absent), first `p.fs16` (city), optional salary text and work-mode tag. `data-id` is a stable 32-char hex id.

Detail JSON (`o` = offer): `ld` description (`\n` separated), `ltr` title, `cn` company, `c`/`l` city/province, `iwt` work mode (1 on-site, 2 remote, 3 hybrid), `pt` first published, `dlu` last updated, `smin`/`smax`/`s` salary (often 0), `lsj`/`lset` contract/hours, `ur` relative url. `c` (company) and `e` (reviews) are ignored.

Known quirk: `iwt` can disagree with the title ("Híbrido" with `iwt: 1`). Treat the description text as a second signal for remote/hybrid.

## Design

### Principles

- Search pipeline (`runs/search-run.ts`) stays source-agnostic. Adding a site = adding one file plus one registry line.
- Same boundary rule as ts-jobspy: **`playwright-core` is imported in exactly one file** (`src/browser/session.ts`). Sources never import it.
- Deterministic and polite: serial requests, delays, page cap. A blocked or failing source reports an error and the run continues with other sources.
- Graceful when Chromium is missing: Computrabajo shows as unavailable (with a reason) and everything else works unchanged. (The package itself is a normal dependency; only the system Chromium can be absent.)
- Every user-facing feature in this plan has a frontend control (see "Frontend").
- Visible window is a feature, not a hack: sources declare they need a visible browser, the user can see (and, if a site needs it, intervene in) what is happening.

### Layout

```
backend/src/jobs/
  types.ts                 Job (unchanged)
  source.ts                JobSource interface + registry (listSources, getSource)
  jobspy.ts                unchanged logic; exposes JobSpy sites
  sources/
    jobspy-source.ts       adapts fetchJobs to JobSource (one source per JobSpy site, or one grouped; see Open)
    computrabajo.ts        the new source
    computrabajo-parse.ts  pure helpers: slugs, URL building, detail JSON -> Job, relative text
backend/src/browser/
  session.ts               ONLY file importing playwright-core. Lazy launch, shared window, placement
  chromium.ts              find an installed Chromium/Chrome (settings override, then known paths)
  screens.ts               list displays, pick the secondary one (pure parser + thin exec wrapper)
backend/src/cli/browser.ts `npm run browser -- [url]`: open the shared window for manual use
```

### `JobSource` interface

```ts
export type SourceContext = {
  /** Present only for sources with needsBrowser. Opens the shared window on first use. */
  browser: BrowserSession | null;
  settings: SearchSettings;
  /**
   * The stored job for (source, sourceId), or null. Lets a source skip expensive
   * detail requests for jobs we already have. insertJob never refreshes existing
   * rows, so returning the stored job is equivalent to re-fetching it.
   */
  knownJob(source: string, sourceId: string): Job | null;
};

export type JobSource = {
  id: string; // stored in jobs.source and settings.search.platforms
  label: string;
  needsBrowser: boolean;
  /** Cheap check for the UI and for run start: package/Chromium present? */
  availability(): Promise<{ ok: true } | { ok: false; reason: string }>;
  fetch(request: FetchRequest, ctx: SourceContext): Promise<FetchResult>; // same FetchResult as today
};
```

`search-run.ts` change: replace the direct `fetchJobs(...)` call with "for each selected platform id, `getSource(id).fetch(...)`, concatenate jobs and errors". Platform ids that are no longer registered are skipped with an error string. `settings.search.platforms` keeps its shape (`string[]`); validation in `routes.ts` checks against the registry instead of `supportedSites`. `GET /api/health` returns `supportedPlatforms` as `{id, label, available, reason?}[]`, and the frontend settings view is updated in the same milestone (S1) so nothing breaks in between.

**JobSpy as sources:** one source per entry of `WORKING_SITES` (ids unchanged, e.g. `indeed`), all built by one factory in `jobspy-source.ts`. Existing saved `platforms` values keep working. `jobspy.ts` stays the only file importing `ts-jobspy`.

**Skipping repeat detail calls (v1):** a new repo function `getJobBySource(source, sourceId)` backs `ctx.knownJob`. In the Computrabajo source, after reading a page's cards, any `data-id` for which `knownJob` returns a job is returned as-is (no detail request); only unknown ids hit the detail endpoint. The existing pipeline then filters and links it to the target exactly as before (`insertJob` reports `isNew: false`), so a second search costs only the search-page loads. Progress counts them under the existing `existing` counter. JobSpy sources ignore `knownJob`.

### Browser session (`browser/session.ts`)

- `getBrowserSession()` returns a singleton with `newPage()`, `open(url?)`, `close()`. Launch is lazy on first `newPage()`.
- Uses a **persistent context** with user data dir `backend/data/browser-profile/` (gitignored). Cookies/consent survive between runs, and a user can log in or solve a challenge by hand in the same window for sites that need it.
- Launch options: `executablePath` from `chromium.ts`, `headless: false`, window position/size from `screens.ts`. **No stealth patches, no header spoofing, no proxies.** If a site blocks a real visible browser, the source reports it; we do not escalate.
- Window lifecycle: opened at the start of the first browser source in a run, closed when the run ends (success or failure). Setting `browser.keepOpen` (default false) leaves it open for reuse.
- `npm run browser -- https://example.com` calls `open(url)` and keeps the process alive until the window is closed. This is the "easy to open" entry point for developing a new source, checking what a site does, or logging in. An optional `POST /api/browser/open` for the UI can come later (needs a decision: it is not in PLAN.md).

### Secondary screen

`screens.ts` returns displays as `{ x, y, width, height, primary }`.

- Linux: parse `xrandr --query` (`WxH+X+Y`, `primary` flag). On this machine: HDMI-1 `1920x1080+0+0` primary, eDP-1 `1366x768+0+1080`.
- macOS / Windows: not in v1; returns `[]`, so the window opens on the default screen. Add later behind the same function.
- Pure function `parseXrandr(text)` is unit-tested with sample output (including single-monitor and disconnected outputs).
- Chromium is launched with `--window-position=X,Y --window-size=W,H` for the chosen display (slightly inset so it is not under a panel).
- Setting `browser.screen`: `'secondary'` (default) | `'primary'` | a display index. `'secondary'` picks the first non-primary display and falls back to primary if there is only one. If detection fails, we log a one-line warning in run progress and open normally.

### Computrabajo source (`sources/computrabajo.ts`)

For each `(query, location)` pair from the target:

1. **URL.** `https://{cc}.computrabajo.com/trabajo-de-{query-slug}` plus `-en-{city-slug}` for a city location. Remote-only searches use `-en-remoto`. `cc` from a country table (`argentina` -> `ar`, plus the other Computrabajo countries); unknown country -> source errors with a clear message. Slugs: lowercase, strip accents, non-alphanumerics -> `-`.
2. **Pages.** `goto(url)`, read result count from `h1.title_page span`, extract cards in-page. Next pages via `?p=N`. Stop when a page has 0 cards, when collected >= `resultsWanted` (existing setting), or at `computrabajo.maxPages` (default 3). Wait 3-5 s (randomised) between pages and between queries.
3. **Detail.** For each card id, plain `fetch` of the detail JSON (no browser), 1 request/second, 1 retry on 5xx. Map to `Job`:
   - `source: 'computrabajo'`, `sourceId`: `data-id`, `url`: card href without the `#lc=` hash.
   - `title`, `company` from detail (fallback to card), `location`: `"{c}, {l}"`, `description`: `o.ld`.
   - `isRemote`: `iwt === 2`, or description/title match for remoto/híbrido; `null` when unknown (existing filter handles `null` via `allowUnspecifiedRemote`).
   - `datePosted`: `o.pt`. `hoursOld` is applied against `o.dlu` (the card's "Hace X" reflects renewals, not the original post).
   - Salary: `smin`/`smax` only when > 0; currency from the country table, interval from `lss`/label when it parses, else `null`.
4. **Block detection.** Status 403/429, a page without the title heading, or 0 cards on page 1 with no "0 ofertas" heading -> push an error (`"computrabajo blocked this request"`) and stop that query; other queries and sources continue. Never retried in a loop.
5. **Dedupe within a run:** by `data-id` across pages and queries (the existing `(source, source_id)` unique index handles the DB).

Extraction runs inside the page (`page.$$eval`), so no HTML parsing dependency is added.

### Settings

`SearchSettings` gains nothing breaking. New block, defaults in `db/repos/settings.ts`:

```ts
browser: { executablePath: string | null; screen: 'secondary' | 'primary' | number; keepOpen: boolean };
computrabajo: { maxPages: number };   // or generic per-source options if a second browser source appears
```

`PUT /api/settings` validates both. Frontend: see next section.

## Frontend (every new feature gets a control)

Frontend rules from AGENTS.md apply (no dependencies, `h()`/`fill()`, API only through `js/api.js`, CSS variables).

| Feature | Frontend |
| --- | --- |
| Source list with availability | Settings: platform checkboxes come from `supportedPlatforms` (`label`); unavailable ones are disabled with the `reason` as help text (e.g. "Chromium not found") |
| Browser window settings | Settings: new "Browser window" section: screen (Secondary / Primary / list of detected displays), Chromium path override (blank = auto), "Keep window open after searches" |
| Open the browser window | Button "Open browser window" in that section (calls `POST /api/browser/open`, optional URL field) plus a hint that it is the same window searches use |
| Computrabajo options | Settings: "Max pages per query" shown when Computrabajo is selected |
| Detected displays | `GET /api/browser/screens` feeds the screen select and a one-line "Detected: HDMI-1 1920x1080 (primary), eDP-1 1366x768" |
| Run feedback | Search progress view: per-target errors already render; add a note when a visible browser window is in use ("A browser window will open during this search") and the count of jobs reused from the database vs newly fetched (`existing` / `inserted`) |
| Block / unavailable errors | Existing error list shows the source name in each message (`computrabajo: blocked ...`) |

New endpoints (documented in `backend/API.md`, listed here because they are outside the original PLAN.md and approved with this plan):

- `GET /api/browser/screens` -> `{ screens: [{index, x, y, width, height, primary}] }` (empty list when undetectable).
- `POST /api/browser/open` `{ url?: string }` -> `{ ok: true }`. Only `http(s)` URLs, otherwise 400. Opens/focuses the shared window; returns 409 with a reason if unavailable.

## Dependency

- Add **`playwright-core`** as a normal runtime dependency (about 2-3 MB, no bundled browser, nothing downloaded). Approved by the user. It is imported only in `browser/session.ts`.
- Requires an installed Chromium or Chrome (found automatically or set in settings). The bundled headless build is **not** used (it was blocked). Missing Chromium makes the source unavailable with a reason, not a crash.
- Update `AGENTS.md` (runtime dependencies line, architecture boundaries: Playwright only inside `browser/session.ts`, source registry) and `PLAN.md` (sources, dependency table) in S4.

## Milestones

Each ends with `npm run check`, `npm test`, `npm run format` on touched files. One milestone per session.

- **S0 Dependency + fixtures.** `npm install playwright-core` in `backend/` (approved). Create trimmed, anonymised fixtures in `backend/src/jobs/sources/__fixtures__/`: a few card HTML snippets from the saved page, and 2-3 detail JSON responses with only the fields we read. No personal data (the saved page includes your session state, so do not copy it wholesale).
- **S1 Source abstraction (no behavior change).** `source.ts`, `jobspy-source.ts`, registry, `search-run.ts` and settings validation switched over, health/platform listing returns `{id, label, available}`. Add `getJobBySource` and `ctx.knownJob`. Settings view updated for the new `supportedPlatforms` shape (labels, availability). Existing tests pass unchanged except for the new platform shape; add a registry test.
- **S2 Browser session.** `session.ts`, `chromium.ts`, `screens.ts`, `npm run browser`, `data/browser-profile/` in `.gitignore`. Tests: `parseXrandr`, Chromium discovery with a fake filesystem list. Add `GET /api/browser/screens` and `POST /api/browser/open` with API tests (fake session). Manual check: window opens on the second screen.
- **S3 Computrabajo source** (including skipping detail calls for known jobs). `computrabajo-parse.ts` (slugs, URL builder, detail -> Job, relative text) with unit tests on fixtures; `computrabajo.ts`; in-page card extraction tested with `page.setContent(fixture)` only when Chromium is present (skipped otherwise). A fake local HTTP server stands in for the detail endpoint, matching the existing "no network in tests" rule.
- **S4 Integration + frontend.** Settings (`browser`, `computrabajo`) and API validation, `API.md`, every frontend item in the table above (settings sections, open-window button, screens list, run feedback), `frontend-plan.md` note, AGENTS.md + PLAN.md updates. Frontend formatted with the frontend prettier command.
- **S5 Verified live run (asks first).** One `npm run search -- --target <id>` with Computrabajo selected, watching counts, filter rejections, the window placement, and whether the block returns at normal volume.

## Adding the next site later

1. Create `jobs/sources/<site>.ts` exporting a `JobSource` (and a `-parse.ts` for pure helpers + fixtures).
2. Register it in `source.ts`.
3. If it needs a window, set `needsBrowser: true` and use `ctx.browser.newPage()`; placement, profile, lifecycle and the screen preference come for free. If it works with plain `fetch`, set `needsBrowser: false` and no browser is launched.
4. Fixture tests as in S3, including the skip-known-jobs path (a known id must trigger no detail request). No changes to `search-run.ts`, the DB, scoring or the API.

## Risks

- **Bot protection can change or escalate** (rate or IP based). Mitigations: polite delays, page cap, no retry loops, clear error, other sources unaffected. If it blocks a visible browser, we stop rather than add evasion.
- **Selectors/JSON shape drift.** The detail JSON uses terse keys that could change. Fixtures catch parser regressions; a missing `ld` yields a per-job error, not a crashed run.
- **Terms of use.** The Argentine legal notice restricts using other users' data for advertising/spam; it does not clearly address automated access. Personal, low-volume, local use of public listings. Worth re-reading before broadening.
- **Visible window** needs a display; it will not run on a headless server. Acceptable for a local single-user app; documented.
- **Linux-only screen detection** in v1.

## Decisions

Settled:

- `playwright-core` is a normal dependency.
- Repeat detail calls are skipped in v1 (via `ctx.knownJob`).
- Every new feature is exposed in the frontend (including the two browser endpoints).
- JobSpy sites become one source each.

Still open (defaults used unless changed):

1. **`datePosted`:** store `pt` (original) and filter freshness by `dlu` (renewed). Default as written above.
2. **Salary currency:** map only when min and max are both > 0, else leave `null`. Default.
3. **`maxPages` default 3** (up to 60 cards per query) and a 3-5 s delay between pages. Default.
