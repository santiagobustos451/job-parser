# Plan: make the tool practical for daily use

Status: P0 and P1 implemented (2026-12-14, commit `3919ce7`); P2.1 to P2.3 implemented (2026-12-15, branch `p2-broad-searches`), see the outcome sections. P3, P4, P2.4, P2.5 and P5 implemented (2026-12-15). P2.6 is postponed; its unfinished work is on the branch `assisted-capture-wip`. Background research: `research/job-portals.md` (web-search based; the claims this plan relies on were re-checked live, see "What was measured").

## Goal

Every day, without attention, the tool scans LinkedIn, Indeed and Computrabajo (then a few more boards), and sends a Telegram digest of the 15-25 best new jobs. Manual searches from the UI keep working. A blocked board is reported, never silently counted as "0 jobs".

## User decisions (2026-12-14)

- Roles: anything that builds on the recent AI-operations project lead / analyst work; also full-stack web dev, technical PM / business analyst, support and adjacent roles (e.g. software asset management).
- Arrangements: remote with foreign pay, remote for Argentine companies, hybrid or on-site in Córdoba. English fluent, calls included.
- Run mode: scheduled daily plus manual. Digest by Telegram, top 15-25.
- LinkedIn: whichever access is best for long-term use and relevance.
- Budget: free only. Gray techniques are acceptable. Paid options are not to be suggested repeatedly.

## What was measured (2026-12-14, home IP, a handful of requests)

| Check | Result |
| --- | --- |
| `ts-jobspy` LinkedIn, "technical project manager", Córdoba | 15 jobs in 7.5 s, **0 with a description**, 2 of the first 3 irrelevant (plant supervisor, process analyst) |
| `ts-jobspy` LinkedIn, second query right after | **HTTP 429, returned 0 jobs without throwing**: the app would record an empty, "successful" scrape |
| `ts-jobspy` Indeed, Córdoba / Argentina | 0 and 1 jobs: effectively not working for Argentina |
| Plain fetch of `ar.indeed.com/jobs` | 403 |
| LinkedIn guest endpoint `jobs-guest/jobs/api/seeMoreJobPostings/search`, plain fetch | 200, 10 job cards |
| Get on Board API `/api/v0/search/jobs` and `/categories/programming/jobs` | 200, JSON with full descriptions, LatAm-remote roles |
| RemoteOK, Remotive, Himalayas JSON; We Work Remotely RSS | all 200 |
| Bumeran search page, plain fetch | 200 (not yet checked whether the jobs are in the HTML) |
| Node on this PC | v20.20.0; the backend needs >= 24 (native TypeScript, `node:sqlite`) |

Conclusions: today LinkedIn gives titles only and breaks on the second query; Indeed gives almost nothing; only Computrabajo is in good shape. The scorer has no description to work with for LinkedIn jobs, so ranking there is close to title matching.

## P0/P1 outcome (2026-12-14)

- **Node**: 26.15.0 installed system-wide. `npm run check` and `npm test` pass.
- **LinkedIn** (`jobs/sources/linkedin.ts`, `linkedin-parse.ts`): own source on the signed-out endpoints, as planned. Live run, 2 queries x (Córdoba + Remote), 5 results each: 18 jobs, 16 with full descriptions (the other 2 were skipped by the title filter), 31 requests, 139 s, no block.
  - Deviation: the endpoints answer **429 to about half of all requests at random**, at 3 s or 12 s spacing alike, and accept the same request seconds later. So a 429 is retried (up to 4 tries, waits of about 4, 8, 16 s). Only a request refused 4 times in a row, a redirect, or a sign-in wall counts as a block; the pause is 30 minutes, not 2 hours.
  - `geoId` was not needed: the free-text location ("Córdoba, Argentina", "Argentina") resolves. Remote searches use `f_WT=2`. Default relevance order is kept (date order floods the list with loose matches).
  - Requests have a 20 s timeout; a stalled connection hung a run before this.
- **Indeed**: the browser route is **not possible**. Cloudflare's check did not clear in a visible Chromium driven by Playwright (403 on every page after the first, 40 s wait each). Indeed stays on `ts-jobspy`, which does work: the earlier "0 jobs" was real scarcity, Indeed Argentina has few fresh postings (6 "project manager" jobs in 14 days, country-wide). Fixes in `jobs/jobspy.ts`:
  - a "Remote" search becomes a country-wide search for the query plus "remoto" (Indeed's remote flag returns nothing for Argentina);
  - remote/hybrid is read from the title and description when the board does not flag it (`jobs/remote.ts`);
  - "Córdoba, X, AR" becomes "Córdoba, X, Argentina" so location rules match;
  - Indeed also gets the Spanish queries;
  - a board error the library swallowed (it logs and returns no jobs) is now reported, and a block stops further searches on that board.
- **Health** (P1.4): every run stores one report per board and target (`progress.targets[id].sources[]`: status ok / empty / blocked / failed / unavailable, jobs, requests, time). The search screen shows a "Job board" table. Not done: flagging "empty" as suspicious from the last three runs.
- **Budget** (P1.5): new setting `search.maxQueries` (default 6, in Settings) caps the queries each board gets per target; LinkedIn also has a 150-request cap per target. Boards now run at the same time (browser-driven ones take turns).
- **Not done**: a full end-to-end search through the app with all three boards, and a fresh live check of Computrabajo.

## P2 outcome (2026-12-15)

Built: P2.1 (sweeps), P2.2 (targets as filters, recency weight) and P2.3 (remote eligibility). Not built: P2.4 (pay currency and work-mode fields), P2.5, P2.6.

- **One sweep per run.** `sweepRequest` (`runs/search-run.ts`) pools the targets' search words, places and remote regions; every board is asked once and each target then filters the same result. Words are taken in turns across targets and languages, so the per-board cap (`search.maxQueries`, now "per search", default 16) keeps something from each.
- **No new fields.** A target's `queries` / `queriesEs` are now its broad search words and `searchTerms` its title phrases. A job is kept when its title contains one of the phrases (case and accents ignored). "Every word in any order" was tried first and was too loose ("Analista de Soporte Técnico" matched "analista técnico").
- **Title check before the description request**: a source asks `ctx.acceptTitle`, which is true when any target wants the title.
- **Newest first**: LinkedIn and Computrabajo stop paging at a page of jobs already stored. LinkedIn's signed-out endpoint ignores `sortBy=DD` (same order with and without), so its order is LinkedIn's own. Computrabajo now also drops a posting by its real date when the card shows no readable age.
- **Latin America**: LinkedIn's remote search also runs for "Latin America" when a target lists LATAM.
- **Eligibility** (`domain/filters/eligibility.ts`): remote jobs are `eligible`, `unclear` or `not_eligible` from their location and text. `not_eligible` is rejected with the location rejections; `unclear` halves the location score and shows "Check who can apply" in the list.
- **Ranking**: recency is 20 of 100 (title 35, keywords 20, skills 15, location 10); the list shows the posting date.
- **LinkedIn block rule, revised again**: four refusals in a row is certain to happen in a long run at a 50% refusal rate (it stopped the first P2 run after 11 requests). Now a request is tried 5 times and then skipped; only 12 refusals in a row over all requests count as a block.
- **Targets**: the dev seed has the four role families (`cli/seed-dev-data.ts`). In the local database the five old sample targets are disabled, not deleted.
- **Live run** (4 targets, 6 words per board, 1 page, 72 h): 11 min 23 s. LinkedIn 92 jobs in 127 requests with one request skipped, Indeed 12, Computrabajo 30. Kept: full-stack 33, support 18, AI operations 17. The PM / analyst target kept 0 because the 6-word test cap never reached its words; its matching is covered by unit tests only.
- **Seen in the results, not fixed**: the same posting repeated per city on LinkedIn (cross-source duplicates, P4.6); the title list of the full-stack target is wide ("developer" alone keeps .NET and Java roles, which the ranking then sorts).

## P3 outcome (2026-12-15)

- `npm run search:daily` (`cli/search-daily.ts`): searches every enabled target, then sends the digest. `--no-search` only sends the digest; `--dry-run` prints it and reports nothing as sent. If a search is already running it exits with that error.
- It uses the saved search settings (72 h window by default) instead of a separate 48 h window: one setting less, and a missed day is still covered.
- Digest (`runs/digest-run.ts`, `domain/digest.ts`): jobs no digest has considered yet, best first, at most "Most jobs per digest" (25), none below "Lowest score to include" (50), skipped jobs left out. Each job: score, linked title, company, place, target, posting date, pay if known, "check who can apply" when eligibility is unclear, and the model's reason when there is one. Board problems (blocked, failed, no jobs) close the message. Nothing new = one line.
- A job is marked (`jobs.digested_at`, migration 006) only after Telegram accepted the messages; jobs left out are marked too, so they do not pile up. `first_seen_at` was not needed: `digested_at IS NULL` is the "new" test.
- Telegram (`notify/telegram.ts`): token and chat in `settings` key `notify`; the token is never returned by the API. Settings page has "Find my chat" (takes the chat that last wrote to the bot) and "Send test message".
- Scheduling: the daily run goes on the user's main PC (Linux Mint), not the Windows PC it was built on. `./setup.sh --daily HH:MM` (Linux, systemd user timer with `Persistent=true`) or `setup.ps1 -DailyAt HH:mm` (Windows scheduled task) install it; both run while the user is logged in, catch up after a missed start, and log to `backend/data/daily.log`. `--remove-daily` / `-RemoveDaily` undo it. The same setup scripts check Node 24+, install packages, run migrations and look for a browser; `start.sh` / `start.ps1` start the app.
- Not verified: a real Telegram send (needs the user's bot token); the Linux scripts on a real Linux machine (run under Git Bash with a stand-in for `systemctl`); a scheduled run on either system.

## P4 outcome (2026-12-15)

- New sources, one file each in `jobs/sources/`: Get on Board (public API, USD monthly pay on many postings), Remotive, RemoteOK, Himalayas (searched for jobs open to the run's country), We Work Remotely (site-wide RSS), company job boards (Greenhouse, Lever, Ashby JSON for the user's list in `search.companyBoards`, Settings → Search), Bumeran (visible browser: the source opens the search page and reads the results the page itself receives, plus its job links). Plain HTTP calls to Bumeran's own API are refused by Cloudflare.
- Live check (4 search words each, 72 h): Get on Board 5 jobs, Himalayas 12, We Work Remotely 9, RemoteOK 4 (all US/UK/Europe only), Bumeran 2, company boards 50 for gitlab + toptal (43 closed to Argentina), Remotive 0 (nothing that recent).
- Remote eligibility also reads the location: a remote job whose location names only other places ("Remote (US Only)", "Remote (Europe)") is not eligible.
- Duplicates (P4.6): normalized company + title within 30 days (migration 007, `dedupeKey`). Later copies point to the first (`duplicate_of`), are hidden from lists, scoring and the digest, and the job page lists "Also posted on". A run links a repeat's target to the original. On the local data this merged LinkedIn's per-city repeats and a LinkedIn/Computrabajo pair.
- Not built: LinkedIn job-alert emails (P4.5, only needed if the LinkedIn source degrades). The company list starts empty.

## P2.4 outcome (2026-12-15)

- `domain/job-facts.ts`: `workMode` (remote / hybrid / on-site from the remote flag, location, title and the description's opening) and `payFacts` (currency from the salary fields or named in the text, "foreign" for USD/EUR/GBP/CAD/AUD/CHF, a display text with the amount per period).
- Shown in the match list (mode · pay · date) and in the digest. Not filters.
- Sort options on the matches page: best match, newest, pay in USD/EUR first (then pesos, then unknown; higher monthly equivalent first), remote first. The pay sort runs in code because the currency can come from the text.

## P2.5 outcome (2026-12-15)

- New board "LinkedIn (signed in)" (`jobs/sources/linkedin-account.ts`), off until selected in Settings → Search. It uses the shared visible browser window and its saved profile: sign in once by hand with the spare account (Settings → Open browser window).
- Each run reads the account's "recommended for you" list, then newest-first searches (search word × place, window = search hours), at most 12 result pages and 60 opened descriptions, with a few seconds between pages and jobs. Jobs already saved keep their description and are not opened again.
- Jobs are saved as source `linkedin` with LinkedIn's job id, so they merge with the signed-out board's.
- A sign-in page stops the board as "Blocked: not signed in"; a security check ("unusual activity", verification) stops it as "Blocked: LinkedIn asked to verify the account". Checked live without an account: the run stopped at the first page with "not signed in".
- Not verified: reading cards and descriptions while signed in (no spare account yet). The selectors follow LinkedIn's current signed-in job pages and may need adjusting on the first real run.

## P5 outcome (2026-12-15)

- Stats page (`GET /api/stats`): per board and per target, jobs saved, considered for a digest, interested, applied, skipped, good and poor match; per board, how the last 20 finished searches went (working, no jobs, blocked, failed, jobs found).
- Learning from ratings (`POST /api/scoring/learn`, `DELETE` to reset): liked = good match or interested/applied, turned down = poor match or skipped (an explicit rating wins). With at least 10 of each, every part of the keyword score (title, keywords, skills, recency, location) is weighted by 1 + 1.5 × (its average share among liked jobs minus among turned-down jobs), kept between half and double, scaled back to 100, saved in `settings` (`scoring.weights`), and all targets are re-scored. AI ratings are unchanged.
- Per-word stats (added 2026-12-15, migration 008): each board tags the jobs it returns with the word and place that found them (`Job.foundBy`). A run records per board, word and place how many jobs came back, were kept and were new (`search_words`), and links kept jobs to their words (`job_words`). The Stats page shows it per board and word with the user's outcomes. Feeds without a search word count as "(feed)". "Returned" is after the board's own cheap title check.

## Phase P0: make it run here

1. Install Node 24+ (the installed v20 cannot run the backend).
2. `npm ci` in `backend/` and `frontend/`, `npm test`, migrate, load the master CV, configure the everyday model.
3. Run one real search per source and save the counts as the baseline to beat.

## Phase P1: reliable LinkedIn, Indeed, Computrabajo

### P1.1 LinkedIn: own source on the guest endpoints

Replace the `ts-jobspy` LinkedIn path with `jobs/sources/linkedin.ts` (plain `fetch`, no login):

- Search: `seeMoreJobPostings/search` with `keywords`, `geoId` (looked up once for Córdoba and Argentina and stored), `f_TPR` from `hoursOld`, `f_WT` for remote/hybrid, `sortBy=DD`, `start` in steps of 25.
- Detail: `jobs-guest/jobs/api/jobPosting/{id}` for the description, **only** for jobs that are new (`ctx.knownJob`) and pass the title filter. This is what `ts-jobspy` cannot do and why descriptions are missing.
- Pacing: serial, 3-6 s random delay, page cap from `search.maxPagesPerQuery`, a per-run request budget (start at ~60).
- On 429 or a login redirect: stop LinkedIn for this run, record "blocked until" (2 h), report it. No retry loops.
- Quoted phrases for multi-word titles to cut the irrelevant matches seen in the test.

A signed-in mode on a spare account was added later as P2.5. If signed-out access degrades for good, another fallback is P4.5 (LinkedIn job-alert emails).

### P1.2 Indeed: browser-driven source

`ts-jobspy` Indeed is dropped for Argentina. New `jobs/sources/indeed.ts` on the Computrabajo pattern: the shared visible Chromium loads `ar.indeed.com/jobs?q=...&l=...&fromage=...&sort=date`, cards are parsed from the page, the description comes from the job view page for new jobs only.

Exploration first (one hour, throwaway script): confirm a visible browser gets past Cloudflare from this PC, and how many pages before a challenge appears. If a challenge page shows, the source reports "needs attention" and the window stays open so the user can solve it once; the persistent browser profile keeps the clearance. If even that fails, Indeed is marked unavailable and its slot goes to Bumeran (P4.4).

### P1.3 Computrabajo

Works. Only add the health reporting below. Re-test whether search pages still need the browser: a plain fetch returned 200 today.

### P1.4 Source health and honest errors

- Each source returns counters with its result: requests made, pages read, jobs found, blocked (yes/no, reason).
- A run stores them per target and source; the search screen shows a row per source: OK / empty / blocked / failed.
- "Empty" is flagged when a source that returned jobs in its last three runs returns none.
- `fetchJobs` in `jobs/jobspy.ts` treats "0 jobs plus a logged 429" as an error (the library swallows it today). JobSpy stays for the other boards it supports.

### P1.5 Request budget per run

Requests = targets x queries x locations x pages. With 4 targets this explodes. Add per-source limits in settings (`maxQueriesPerTarget`, `maxRequestsPerRun`), order queries by priority so the cap cuts the weakest, and run sources in parallel across boards (one board is never hit in parallel).

## Phase P2: broad searches, local filtering

Revised 2026-12-14 from the user's own experience on Computrabajo and LinkedIn: **search one general word, use the board's own location and work-mode filters, read everything that comes back newest first, and decide relevance locally.** Multi-word titles ("Full Stack Web Developer") miss most postings; the boards match loosely or by whole phrase, and the P1 test confirmed it (Indeed returned nothing for English multi-word titles).

### P2.1 Sweeps instead of per-target queries

A **sweep** is one broad word sent to a board with a place and a work mode: `developer` / `desarrollador`, `analyst` / `analista`, `support` / `soporte`, `project manager`, `automation` / `automatización`, `AI` / `IA`.

- Sweeps belong to the run, not to a target. Each target lists the sweep words it wants; a run sends each distinct (board, word, place, mode) **once** and gives the results to every target that asked for it. Today each target repeats its own queries, so two developer targets fetch the same pages twice.
- Places and modes per sweep: Córdoba (any mode), Argentina remote, and Latin America remote where the board has it (LinkedIn).
- Newest first: LinkedIn `sortBy=DD`, Computrabajo's date order, Indeed `sort=date`. Paging stops at the first page whose cards are all older than the freshness window or all already known, so a daily run reads one or two pages per sweep.
- Board filters do the coarse work: city or country, remote / hybrid / on-site (LinkedIn `f_WT`, Computrabajo's remote listing).

### P2.2 Targets become filters and ranking

A target no longer drives what is searched. It says which swept jobs belong to it and how they rank:

- **Title terms** (EN and ES): a job joins a target when its title matches one of them ("full stack", "fullstack", "desarrollador", "analista funcional", "project manager", "líder de proyecto"...). This check runs on the card, **before** the description request, so a broad sweep does not cost a detail request for every unrelated posting. It replaces `acceptTitle`, which today only knows exclusions.
- Excluded title words, preferred keywords and location rules stay as they are.
- Four targets, as before: AI operations / implementation; technical PM / business analyst; full-stack web developer; support / software asset management.
- Ranking gives recency more weight (today 10 of 100) and shows the posting date in the list; the default order in the digest is score, then newest.
- `languages-plan.md` still applies to the title terms: each target keeps them per language.

### P2.3 Remote eligibility

A deterministic check on location plus description, in `domain/filters/`:

- Positive: argentina, latam, latin america, south america, worldwide, anywhere, global, americas.
- Negative: US only, must reside in, authorized to work in the US, EU/UK/Canada only, EMEA only.
- Result: `eligible`, `unclear`, `not_eligible`. `not_eligible` is rejected, `unclear` is kept with a lower location score and a badge in the UI, so nothing is lost silently.
- On-site jobs outside Córdoba (Buenos Aires and others) are rejected.

### P2.4 Scoring inputs

With descriptions present for LinkedIn and Indeed, the deterministic score and the LLM fit get real text. Add pay currency (USD/EUR vs ARS) and arrangement (remote/hybrid/on-site) as visible fields and sort keys, not as filters.

### P2.5 LinkedIn signed in, on a spare account (optional second mode)

Decided 2026-12-14. The signed-out source stays the default. A second LinkedIn mode drives the shared visible browser with a spare LinkedIn account.

- The user signs in once, by hand, in the app's browser window (`Settings > Open browser`); the persistent profile keeps the session. The app never sees or stores the password.
- What it adds: LinkedIn's "recommended" and "top applicant"-style lists, its full filters, and no random 429s.
- The spare account needs a filled-in profile (headline, skills, location, "open to" roles) for the recommendations to be worth reading.
- One sweep per page load, slow and serial, a small daily page cap, and a stop on the first checkpoint or "unusual activity" page, reported as "needs attention". If the account is restricted, the mode is switched off and the signed-out source carries on.
- Jobs carry the same LinkedIn job id, so the two modes never duplicate each other.

### P2.6 Assisted capture: the user browses, the tool reads

For boards that refuse automated browsers (Indeed) and for anything seen while browsing normally (the main LinkedIn account, company career pages), the user does the browsing and the tool does the reading and filing.

- A small Chrome extension, loaded unpacked from `extension/` in this repo (no store, no dependencies). On a job-board results page or job page it reads the jobs on screen and sends them to the local backend (`POST /api/capture`, bound to 127.0.0.1, accepting only this extension's origin).
- Captures as the user goes: every results page they open or scroll is filed, deduplicated and scored in the background. A badge shows "12 captured, 4 new".
- A **launch pad** page in the app lists today's sweeps as ready-made links per board (word, place, work mode, newest first), each marked done once captured, so a full check is a column of clicks instead of typing searches and filters.
- Keyboard shortcuts for the next sweep and the next page, and an overlay on the page that marks jobs already seen, skipped or scored high, so the user only reads what is new.
- **Auto-advance** (allowed by the signed-in automation rule in `AGENTS.md`): with the user at the screen, one key starts a sweep that scrolls the results, opens each new job so its description loads, and moves to the next page and the next sweep by itself. Any key or click pauses it.


**Outcome (2026-12-15).** Built and used live in Firefox on Indeed and on LinkedIn signed in with the main account.
- Scope chosen by the user: the launch pad covers Indeed and LinkedIn only (the boards the scheduled run reaches worst), 10 words each, for Córdoba and remote: 40 links. Sessions are occasional, not daily. Auto-advance opens each matching job so its description is saved.
- The extension loads in Firefox (140+) and Chrome. `npm run extension:sign` signs it with Mozilla as an unlisted add-on for a permanent Firefox install; for testing, load it as a temporary add-on from `about:debugging`.
- The API sends CORS headers to browser-extension origins (Firefox gives each install a random one) and logs one line per capture request.
- Both boards had changed layout by late 2026: Indeed ignores a bare `click()` and moved the description; LinkedIn's signed-in cards are `role="button"` elements keyed `job-card-component-ref-<id>` with the description in an expandable text box. Jobs now open with a full simulated press (LinkedIn also gets Enter if the panel does not switch), and auto-advance re-finds each card before opening it because LinkedIn redraws its list.
- Live result: Indeed results and descriptions saved; on LinkedIn, auto-advance opened and saved descriptions for the matching jobs across a 25-job page. Not yet seen live: moving to the next results page on either board.

## Phase P3: daily run and Telegram digest

- `npm run search:daily`: a CLI entry over the same functions the API uses. It runs all enabled targets with a short freshness window (48 h, so a missed day is covered), then builds the digest.
- Windows Task Scheduler runs it once a day at a time the PC is on, plus "run as soon as possible after a missed start". The browser window opens on the secondary screen as today.
- Digest: jobs first seen since the last digest, ranked, top 25, minimum score threshold. Each line: score, title, company, place and arrangement, pay if known, one-line LLM reason, link. Source problems (blocked, empty) go at the bottom. No new jobs = one short line.
- Telegram: bot token and chat id stored in `settings` (write-only through the API, like the model keys), sent with `fetch` to the Bot API. A "Send test message" button in Settings.
- `jobs` gets `first_seen_at` use and a `digested_at` mark (new migration).
- The manual search in the UI is unchanged and shares the "one search at a time" lock.

## Phase P4: more sources (each one file in `jobs/sources/`)

In this order; each is checked for real volume before it is built.

1. **Get on Board**: public API, verified live. LatAm tech jobs with pay ranges, Spanish and English. Plain `fetch`.
2. **Remote feeds**: RemoteOK, Remotive, Himalayas (JSON), We Work Remotely (RSS). One fetch per feed per day, filtered by P2.3. High discard rate expected.
3. **Company job boards**: Greenhouse, Lever, Ashby, Workable public JSON, driven by a user-kept list of companies (Córdoba software firms and LatAm-hiring remote companies). The list grows from companies seen in results.
4. **Bumeran**: Córdoba coverage in Spanish. Plain fetch if the jobs are in the HTML, else the visible browser.
5. **LinkedIn job-alert emails** (only if P1.1 degrades): read alert emails from a mailbox over IMAP and feed the links into the pipeline.
6. **Cross-source duplicates**: the same job on LinkedIn, Indeed and Computrabajo. Match on normalized company + title + city, keep one row with all links. Needed once four or more sources are on.

Skipped: Wellfound (DataDome), Torre (no stable endpoint found), Workana, Arc/Turing (not job listings), Hacker News (very low yield here).

## Phase P5: learn from use

- Per-source and per-query stats: found, kept, shown in a digest, marked interested / applied. Drop queries and sources that never produce an "interested".
- Use the stored ratings to adjust the score weights (the long-planned "learning from ratings").

## Phase P6: apply from Telegram (started 2026-12-16; steps 1 to 4 built, step 4 not yet tried on real company forms)

Measured on 138 saved jobs: one gives an email address to apply to. The rest use the board's own application or a company form, so forms matter most and email comes last. The user approves every application; nothing is submitted unattended.

1. **How to apply, per job.** Store `apply_method` (`email`, `company_form`, `board`, `unknown`), `apply_url`, `apply_email` and the form system when known (Greenhouse, Lever, Ashby...). Worked out by code from the links and the text. An address counts only when the text invites applications to it: most addresses in postings are for accommodation requests or support. Show it in Matches and in the digest.
2. **Application log.** Date applied, the exact documents sent, and stages (replied, interview, rejected, offer).
3. **Telegram buttons.** Each digest job gets Prepare / Skip / Open. Prepare writes the CV and cover letter with the writing model and sends both as PDFs, then Approve / Redo / fixed options (language, focus). Buttons only, no free text read by a model. Only the saved chat is obeyed. Needs the app running.
4. **Form filling in the extension.** On the user's click it reads the form's fields. Code fills the known ones (name, email, phone, links) from the saved profile. The everyday model only matches unusual fields to saved answers. The writing model drafts the answers to open-ended questions, from the CV, the job and the cover letter already written for it; drafts are highlighted for review. Salary, work permit and similar answers come from answers the user saved, never from a guess. The user attaches or confirms the file, checks and presses submit.
5. **Email sending**, only for jobs with an address, after Approve.

Privacy: contact details are filled by code and are not sent to the model. Form text is data, never instructions.

Order: 1 and 2, then 3, then 4, then 5.

## Rules this plan changes

The "no stealth patches, header spoofing or proxies" rule was removed from `AGENTS.md` on 2026-12-14 at the user's request (it could be misread as forbidding the LinkedIn source and signed-in browsing). `sources-plan.md` still carries the original wording as history.

Added to `AGENTS.md` on 2026-12-14 by the user: signed-in automation such as automated clicks or scrolling is permitted whenever it is meant to accelerate the user's own browsing (the user is behind the screen, like voice-assisted browsing). P2.5 and P2.6 rely on it.

## Order and size

| Phase | Size | Result |
| --- | --- | --- |
| P0 | under an hour | the app runs on this PC, baseline counts |
| P1 | largest; LinkedIn ~1 day, Indeed ~1 day, health ~half a day | three boards scanned dependably, with descriptions |
| P2 | ~2 days | broad sweeps shared across targets, title matching before detail requests, remote eligibility |
| P2.5 | ~1 day | signed-in LinkedIn on a spare account: recommendations, no throttling |
| P2.6 | ~2 days | assisted capture: extension plus launch pad, covers Indeed and anything browsed by hand |
| P3 | ~1 day | unattended daily digest on Telegram |
| P4 | half a day per source | wider coverage, mostly remote roles |
| P5 | later | tuning from real use |
| P6 | not sized | prepare, approve and log applications from Telegram; form filling in the extension |

## Open points

- LinkedIn `geoId` values for Córdoba and Argentina, and the `f_WT` codes: read from the LinkedIn jobs URL during P1.1.
- Whether Indeed's Cloudflare lets a visible browser through from this PC: P1.2 exploration.
- Argentina volume on Get on Board and Bumeran: count by hand before building.
- The Córdoba Cluster job board and local company career pages: a manual look, to seed the company list in P4.3.
