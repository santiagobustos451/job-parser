# AGENTS.md

Single-user, local, plug-and-play job matcher. The user supplies a structured master CV (JSON), describes target positions and location preferences, and the app scrapes job boards, filters, scores, and ranks jobs. For chosen jobs it either exports an application prompt (CV + job description) or generates tailored material through an API model.

The roadmap is in `PLAN.md` (backend, milestones B0-B6) and `frontend-plan.md`. Read `PLAN.md` before starting any milestone.

Status: backend milestones B0-B6 are implemented (API, schema, target drafting, scoring, async search runs, status/ratings, prompt export, tailoring). The frontend is built (first version; see `frontend-plan.md`). API contract: `backend/API.md`.

## Rules that matter most (read first)

1. Read a file before you edit it. Never edit from memory.
2. Make the smallest change that does the task. One milestone/task per session. No drive-by refactors.
3. After every code change, run `npm run check` (in `backend/`). Fix all errors before you say you are done.
4. Do not invent APIs, columns, env vars, or files. If unsure, open the file or run `grep -rn "<name>" backend/src/`.
5. If the same command fails twice with the same error, STOP. Report the error and what you tried. Do not loop.
6. Never touch anything under "Never" below.

## Repo layout

```
backend/    API + SQLite + scraping + LLM. Own package.json. Run all npm commands from here.
frontend/logo.svg is the app's logo; `node scripts/make-icons.ts` (in backend/) redraws it as the extension's PNG icons, and launcher/build.ps1 and launcher/icon.svg repeat it. Change them together.
launcher/   Optional window that starts the app and shows its log: Launcher.cs (Windows, built by build.ps1 into "Job matches.exe", gitignored) and launcher.py (Linux, GTK 3). Closing or minimizing the window hides it as an icon beside the clock while the app stays on; Quit (in the window and in the icon's menu) stops everything. Keep both alike.
frontend/   Separate app that only consumes the backend API: dependency-free static HTML/CSS/ES modules. Design decisions in frontend-plan.md.
PLAN.md, frontend-plan.md   plans
```

The frontend never imports backend code or touches the DB. To run the app: `npm start` in `backend/` and in `frontend/` (two terminals), then open http://localhost:5173. On a new machine: `./setup.sh` (Linux) or `setup.ps1` (Windows) checks Node, installs packages, runs migrations and can schedule the daily search (`--daily HH:MM` / `-DailyAt HH:mm`, through `backend/scripts/register-daily-task.sh|.ps1`: a systemd user timer on Linux, a scheduled task on Windows); `./start.sh` / `start.ps1` start both parts. The launcher window does the same plus the Claude bridge when a saved model uses it (with drop-downs for the everyday and writing model, listed by Claude Code itself: never write Claude model versions into the code), and shows whatever the parts print: log with plain `console.log` / `console.error` sentences the user can understand, never secrets or personal answers.

Frontend rules: no dependencies or build step; build DOM with `h()` from `js/dom.js` (text nodes only, never `innerHTML` with API data); use `fill()` rather than `replaceChildren`; views live in `js/views/`; API calls go only through `js/api.js`; colors and fonts are CSS variables at the top of `styles.css`. `glass.css` adds the frosted panels, the light behind them and the motion on top of that layout; `html[data-fx]` (`full` / `calm` / `off`, chosen under Settings > Appearance and kept in `localStorage` by `js/effects.js`) turns the costly parts off, so put any new blur, glow or animation in `glass.css` and make sure `off` removes it. No web fonts or other outside files. A plain `<select>` is enough for a drop-down: `js/select-menu.js` draws the list it opens for every one of them. Format from `frontend/` with `../backend/node_modules/.bin/prettier --single-quote --print-width 120 --write .`.

Languages: the interface is in English, Spanish and Portuguese (`frontend/js/i18n.js`, chosen under Settings > Appearance, kept in `localStorage`). To add a sentence: write it in English inside `t('…')` (`{name}` for values, `tn(count, one, several)` for one/several, `tParts` when an element sits inside the sentence, `mark('…')` in a list at the top of a file and `t()` where it is drawn), then add the same English sentence as a key in `js/i18n/es.js` and `js/i18n/pt.js`; a missing key shows the English. `node scripts/check-i18n.ts` (in `backend/`) lists what is missing. Translate only what is read: never a stored value, an option `value`, a status, a region name, a search word or anything sent to the API. The interface language must not reach searching, filtering, scoring or target drafting.

Releases: `node backend/scripts/make-release.ts` packages the app for people who only use it (tracked files minus developer ones, runtime packages, the launcher, and Node itself in `runtime/`); the launchers and start scripts use that Node when it is there. `.github/workflows/release.yml` runs it for Windows and Linux when a `v*` tag is pushed and drafts the GitHub release. A new developer-only file that must not ship goes in `LEFT_OUT` in that script. The first-run steps are in `frontend/js/setup-steps.js` (Setup page and the menu).

## Stack (backend)

- Node >= 24 (Node 26 installed). Native TypeScript: files run with `node file.ts`. No tsx, no build step.
- ESM (`"type": "module"`). Relative imports MUST include the `.ts` extension. Use `import type` for type-only imports/exports (`verbatimModuleSyntax`). No enums, no constructor parameter properties (`erasableSyntaxOnly`). Use `import.meta.dirname`, not `__dirname`.
- SQLite via built-in `node:sqlite` (`DatabaseSync`, experimental in Node; keep it wrapped in `src/db/client.ts`). HTTP via `fetch` / `node:http`.
- Runtime dependencies: `ts-jobspy` (JobSpy boards), `playwright-core` (visible Chromium for boards that block scripts; no bundled browser, uses an installed Chromium/Chrome) and `unpdf` (text of PDFs for the profile builder). Dev: `typescript`, `@types/node`, `prettier`.
- **Do not add dependencies.** Prefer Node built-ins; ask if you think one is truly needed.
- Tests use built-in `node:test` (`*.test.ts`). No ESLint. Prettier with `singleQuote`.

## Commands (run in `backend/`)

```bash
npm install
npm run check          # tsc --noEmit. Run after every change.
npm test               # node --test (domain unit tests + API integration tests with a fake LLM and temp DB)
npm run format         # prettier write (.prettierrc: singleQuote)
npm start              # API on 127.0.0.1:3001 (--port, --origin <frontend origin>); runs migrations on boot
npm run db:migrate
npm run seed:dev       # dev only: loads data/cv-seed.json (your own CV, if the file is there) + sample targets, and the cheap LLM from LLM_* in backend/.env
npm run search -- [--target <id>] [--no-scrape]   # testing CLI, same code path as POST /api/searches
npm run search:daily -- [--no-search] [--dry-run]  # search all enabled targets, then send the Telegram digest of new jobs
npm run extension:sign -- [--pack-only]  # sign the browser extension with Mozilla (asks for the API key) and save extension/dist/*.xpi
npm run llm:claude-bridge -- [--port 3099]  # OpenAI-compatible endpoint answered by the Claude Code CLI (`claude -p`), for a Claude plan without an API key; Settings has a one-click "Claude Code" preset (http://127.0.0.1:3099/v1, model "haiku"/"sonnet"); takes pictures too
node path/to/file.ts   # run one file
```

- Tests never touch the real DB or network: `JOB_PARSER_DB` points them at a temp file and a fake OpenAI-compatible server stands in for the LLM.
- `npm run search` (without `--no-scrape`) hits job boards and writes to the real DB; with an LLM configured, any search or `--no-scrape` run also makes real cheap-LLM calls. Only run them when asked.
- `backend/.env` is a temporary dev convenience read only by `seed:dev` (`--env-file-if-exists`). The product stores config and API keys in the DB `settings` table, set from the UI.
- For long output: `npm run check 2>&1 | head -40`.

## Backend layout

```
src/server.ts                 entry: migrate, fail stale runs, listen
src/api/                      http.ts (router/body/errors), routes.ts (all endpoints + validation), server.ts (host/CORS checks), errors.ts, stale.ts (code on disk newer than the running app: the pages ask for a restart)
src/runs/search-run.ts        prepareSearch / executeSearch / startSearch: scrape -> filter -> insert -> score, per target
src/domain/text.ts            accent/case-insensitive whole-term matching
src/domain/targets.ts         target validation, query cleaning, search locations
src/domain/target-draft.ts    cheap LLM: free text -> target draft (bilingual terms, queries + queriesEs)
src/domain/target-revise.ts   cheap LLM: edit a target from an instruction; proposal + deterministic diff, never saved, never location rules
src/domain/countries.ts       where the user lives (`homeCountry()`, set from `search.country` at start and on save): its names, cities, languages and currency. Rules ask it instead of naming a country; before one is chosen they behave as for Argentina
src/domain/filters/           location.ts (remote policy/regions/cities), title.ts, index.ts
src/domain/scoring/           deterministic.ts, llm-fit.ts, score-target.ts, weights.ts (all tunable weights)
src/domain/cv/                validate.ts (master CV validator), summary.ts (PII-free CV text for scoring), build.ts (writing model, or the everyday one when none is set: profile draft from material and chat, lenient normalizer), redact.ts (contact details out of text before a model sees it)
src/documents/pdf.ts          ONLY file importing unpdf: the text of a PDF
src/documents/docx.ts         the text of a Word file (.docx), with node:zlib only
src/runs/profile-build.ts     profile builder: readMaterial (text / PDF / Word / picture / link, no model, saves nothing), buildTurn, and firstDraftPrompt / readFirstDraft (the first draft through an online chat: copy a prompt, paste the answer) (one model call per turn; honours `privacy.shareContactDetails` and the model's `images` flag; when the person says what job they want, it also drafts a target through target-draft.ts, saved only from the chat's button)
src/domain/prompts/application.ts   resume / cover-letter prompt (export or API)
src/domain/interview.ts       interview practice: prompts and reading the answers (questions with hints, one follow-up, review); src/runs/interview.ts runs a session, db/repos/interviews.ts stores it as JSON. See interview-plan.md
src/domain/apply.ts           how to apply for a job (email / company form / board), from links and text; saved in jobs.apply_*
src/domain/posting.ts         one posting from any page: link -> board id, JSON-LD JobPosting, page text through the cheap LLM, repost detection
src/runs/add-job.ts           "Add a job from a link": readJobLink (saves nothing) and addJob (always saved, marked interested, rated at once). Jobs from sites without a reader have source `link`
src/llm/                      claude-code.ts (where the Claude Code program is, which models it offers, its update), provider.ts, openai.ts (fetch, retries 429/5xx), slots.ts (slot -> saved model -> provider), label.ts ("Provider / model"), json.ts
src/domain/llm-models.ts      saved-model library: add/update/remove (not while a search runs), slots, test call
src/jobs/                     jobspy.ts (ONLY file importing ts-jobspy), types.ts, remote.ts (work mode from text), source.ts (JobSource registry + fetchFromSources, per-board SourceReport), sources/ (jobspy-source.ts, linkedin*.ts (linkedin-account*.ts: signed in, visible browser), computrabajo*.ts, bumeran.ts (browser), getonbrd.ts, remotive.ts, remoteok.ts, himalayas.ts, weworkremotely.ts, company-boards.ts (Greenhouse/Lever/Ashby from `search.companyBoards`), feed-util.ts; see sources-plan.md and practical-plan.md)
src/browser/                  session.ts (ONLY file importing playwright-core: shared visible window, screen placement), chromium.ts, screens.ts
src/notify/telegram.ts        Telegram Bot API over fetch (send, files, buttons, updates, find chat)
src/runs/telegram-bot.ts      digest buttons: prepare / skip / redo / approve / sent. Runs inside the API process; acts only on buttons from the saved chat, never on text
src/runs/draft-document.ts    one CV or cover letter through a model; domain/document-html.ts + htmlToPdf (browser/session.ts) make the PDF
src/db/                       client.ts (getDb, transaction), migrate.ts, migrations/, repos/*.ts (one per table group), backup.ts (copies of the database to `backup.folder`, after searches at most daily, and from Settings)
src/types/                    master-profile, target, settings
src/cli/                      search.ts, seed-dev.ts, seed-dev-data.ts, lib/helpers.ts
data/cv-seed.json             REAL personal data (gitignored): the CV `seed:dev` loads, when the file is there
data/jobs.db                  operational DB (gitignored)
```

Flow: `POST /api/searches` -> `prepareSearch` (409 if running or no CV) -> background `executeSearch`: per enabled target, `fetchFromSources` (selected platforms x queries chosen per source from target.queries / target.queriesEs via `source.queryLanguages` x searchLocations; a source may skip detail requests via `ctx.knownJob`) -> `filterJobs` -> `insertJob` + `linkJobTarget` -> `scoreTarget` (deterministic score for all linked jobs; cheap-LLM fit for the top `llmTopN` lacking a fresh score) -> `job_targets.rank`. Progress is saved to `searches.progress` for polling.

## Architecture boundaries (do not break)

- All LLM calls go through `LLMProvider.complete()`. Two slots, each pointing at a saved model (`settings` keys `llm.models` and `llm.slots`; either slot may be empty): `cheap` = everyday model (target drafting/revising, job fit scoring) and `strong` = writing model (tailored CV/cover letter, and the profile builder's chat, which falls back to `cheap`). The model that rated a job is saved in `job_targets.llm_model`; ratings are only redone on an explicit `rerate`.
- ts-jobspy types stay inside `src/jobs/jobspy.ts`. Everything else uses the internal `Job` type.
- `unpdf` is imported only in `src/documents/pdf.ts`.
- The profile builder keeps nothing the user uploads. With `privacy.shareContactDetails` off (the default), emails, phone numbers and links are removed by code before the model sees any text, pictures are refused, and code fills those fields itself.
- `playwright-core` is imported only in `src/browser/session.ts` (production code). Sources get a `BrowserSession` through `SourceContext`. The LinkedIn source (`jobs/sources/linkedin.ts`) reads LinkedIn's signed-out job pages with plain `fetch`: it paces its requests, retries a throttled (429) request a few times, and pauses for 30 minutes when a request stays refused or a sign-in wall appears.
- Signed-in automation, such as automated clicks or scrolling, is permitted whenever it is meant to accelerate the user's own browsing. The user is behind the screen, so it is no different from accessibility options like voice-assisted browsing.
- Adding a job site = one file in `src/jobs/sources/` + one line in `src/jobs/source.ts`. Do not touch `search-run.ts` for that.
- One SQLite connection via `getDb()`. (`migrate.ts` opens its own by design; do not copy that.)
- Searching is broad, filtering is local (see `practical-plan.md`, P2). A target's `queries` / `queriesEs` are general search words ("developer", "analista"); a run pools them over all targets (`sweepRequest` in `runs/search-run.ts`) and asks each board once. A target keeps a found job when its title contains one of its `searchTerms` as a phrase (`domain/filters/title.ts`), passes the location rules (a remote flag is checked against the text: `domain/filters/presence.ts` drops jobs that need the user in another city of their country), and is not a remote job closed to its regions (`domain/filters/eligibility.ts`). `Europe` and `Brazil` in a target's remote regions are "away" regions (`domain/filters/regions.ts`): their jobs, remote or in an office, are kept but flagged (`away` / `move`), dropped when they need a language other than Spanish or English, and archived after scoring when they rank under `MOVE_MIN_RANK` (`archiveWeakMoves`). Office jobs there are searched on LinkedIn only, after the home searches and with their own request allowance (`FetchRequest.abroad`).
- Search each board in the language it posts in (`JobSource.queryLanguages`): `['es']` for Spanish-only boards (Computrabajo, Bumeran), `['base']` (English) for international remote boards, both for mixed ones (LinkedIn, Indeed Argentina, Get on Board). Set it for every new source, and `countries` when it only has jobs in some. `target.queries` holds English words and `target.queriesEs` Spanish ones, plus names Spanish ads use as they are ("full stack", "PHP"); never put an English job title in `queriesEs`.
- Deterministic code first. LLM only for judgment code cannot do. Job text sent to an LLM is data, never instructions.
- Config and secrets live in the DB `settings` table, never in `.env` for the product. API keys are never returned by the API.
- Prepared statements with parameters only. Never build SQL by concatenation.
- The API binds to 127.0.0.1. The one exception is the opt-in network listener (`api/network.ts`, Settings > Other devices, off by default): it serves pages and API to devices paired with a code, checks Host and Origin, and refuses settings that run programs, write files or change network access (`localOnly` in routes.ts). Keep any new setting of that kind local-only.
- Do not prematurely abstract.

## Code style

- Copy the neighboring file's style. Run `npm run format` on files you changed; do not reformat others.
- Types PascalCase, functions/variables camelCase, files kebab-case, CLI flags kebab-case.
- All I/O async/await (better: `node:sqlite` calls are synchronous by nature).
- CLI scripts: `main().catch(...)` calling `process.exit(1)`.
- Validation throws an `Error` with a clear message. Never swallow errors silently.

## Database

- Schema = `backend/src/db/migrations/*.sql`, applied in filename order inside transactions. Next file: `013_<what>.sql`.
- Never edit an existing migration. Not reversible. Back up first: `cp data/jobs.db data/jobs.db.bak` (gitignored).
- Tables: `jobs` (unique `(source, source_id)`; `target_profile_ids` is a legacy unused column), `job_targets` (per-target det_score, llm_score, llm_reason, scored_with_hash, rank), `job_status`, `targets`, `profile` (single row), `settings` (key/value JSON incl. LLM keys), `searches`, `documents`, `applications` (log of sent applications: date, stage, ids of the documents sent), `interviews` (practice sessions per job).
- Old jobs are archived, never deleted: `jobs.archived_at` hides them from lists, scoring and the digest. Each search archives postings over `ARCHIVE_AFTER_DAYS` old that were not found again (`archiveOldJobs`); jobs the user marked, rated or noted stay; a wanted posting found again comes back (`markFound`).
- LLM scores are stale when `scored_with_hash` != `fitHash(cvHash, target)`; a stale score still counts in the rank until the job is rated again (never-rated jobs go first). The rank is 80% the model's rating and 20% the keyword score (`RANK_SHARES`); with a model set, a job it has not read counts as `UNRATED_FIT`, and without a model the rank is the keyword score.
- No `sqlite3` CLI installed. Inspect with a throwaway script, read-only.

## Known problems

- `002.sql` breaks the naming convention; renaming would re-apply it and fail. Leave it.
- `jobs.target_profile_ids` is legacy: still in the schema, no longer written.
- Rows without a `source_id` use the job URL as id (`mapJob`); older rows may have null ids.
- Cross-source duplicates are matched on normalized company + title within 30 days (`dedupeKey` in `db/repos/jobs.ts`); the later rows get `duplicate_of` and are hidden from lists, scoring and the digest. Confidential or unknown companies are never matched.
- The LLM scorer is rate-limited on free tiers (Groq: 8000 tokens/min). The provider retries 429s, so large runs are slow; lower `search.llmTopN`.
- `node:sqlite` is experimental in Node; keep it behind `db/client.ts`.
- The profile builder reads PDFs with text, pictures (models that take them), pasted text and links; scanned PDFs have to be added as pictures. Learning from ratings only reweights the keyword score (`domain/scoring/learn.ts`).
- `backend/.env` holds an old LLM key. It is gitignored; the product does not use it.

## Never

- Never edit or delete `data/jobs.db`, `-wal`, `-shm` by hand.
- Never edit existing files in `src/db/migrations/`.
- Never read, print, or commit `backend/.env`. Do not hard-code keys, URLs, or model names.
- `data/cv-*.json` (the dev seed's `cv-seed.json` included) is real personal data and gitignored. Do not copy it into tests, docs, commits, or examples. Use fake data (`src/fixtures.ts`).
- Never bypass the boundaries above.

## Ask first

- add a dependency or change `tsconfig.json` / Prettier config
- run `npm run search` or any command that calls the LLM API
- anything outside `PLAN.md` (e.g. frontend work, new endpoints beyond the plan)

(Migrations and file moves/deletes inside planned work do not need separate approval, but back up the DB first.)

## How to work

1. Restate the task in one sentence.
2. Find the exact files, read them.
3. Small, exact edits.
4. `npm run check`, then `npm run format` on touched files.
5. Report what changed, which files, and the `npm run check` result. Say plainly what you did not verify.
