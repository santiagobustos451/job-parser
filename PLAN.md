# Plan: plug-and-play job matcher (backend first)

## Product

Single user, local install. The user supplies a pre-structured master CV (JSON), describes target positions, sets location preferences per target, and presses Search. The app scrapes, filters, scores, and returns jobs ranked best-first. For jobs the user likes, the app produces an application prompt (CV + job description) to paste into any AI site, or generates the tailored material through an API model.

Out of scope for now: PDF CV import, accounts/multi-user, learning from ratings (ratings are stored from day one), scheduling, cross-source dedupe, DOCX export.

## Architecture

Two separate applications in one repo:

```
backend/    HTTP JSON API + SQLite + scraping + LLM (this plan)
frontend/   consumes the API only (see frontend-plan.md)
```

- The frontend knows nothing about SQLite, ts-jobspy or LLMs; it talks to `/api/*` only.
- Backend binds to `127.0.0.1` only. CORS allows only the configured frontend origin. No auth (single user, local).
- Long operations (scraping) are async runs: `POST` returns a run id immediately, the client polls `GET`.
- One SQLite connection (`getDb()`), prepared statements only, as today.
- Existing boundaries stay: LLM calls only through `LLMProvider`; ts-jobspy only inside `jobs/jobspy.ts`; deterministic code before LLM.

## Dependencies (minimize; Node 26 is installed)

Node's built-ins replace most of the current runtime deps:

| Today               | Replace with                                   | Notes                                                                 |
| ------------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| `better-sqlite3`    | `node:sqlite` (`DatabaseSync`)                 | No native build. Same sync prepared-statement style. Marked experimental by Node; wrap it in `db/client.ts` so it is swappable. |
| `openai`            | `fetch` against `{baseUrl}/chat/completions`   | `OpenAICompatibleProvider` becomes ~40 lines; removes the SDK and `undici`. |
| `dotenv`            | nothing                                        | Config lives in the `settings` table, set from the UI. No `.env`.     |
| `tsx`               | Node native TypeScript (type stripping)        | Needs `.ts` extensions in relative imports, `erasableSyntaxOnly`, no enums or constructor parameter properties. |
| HTTP framework      | `node:http` + small router                     | Hand-written validators, no zod.                                      |
| tests               | `node:test`                                    | Scoring and filters only.                                             |

Result: runtime = `ts-jobspy` only (it brings axios, cheerio, etc., unavoidable for scraping). Dev = `typescript`, `@types/node`, `prettier`. Set `"engines": {"node": ">=24"}`.

Migrating the dependency set is part of B0 and each swap is verified with `npm run check` plus a smoke run before moving on.

## CLI (testing only)

The CLI stays as thin wrappers over the same backend functions, for development and quality checks (e.g. `score` over existing DB jobs, `search` for one target). It is not a user interface: no new CLI features beyond what testing needs, and no logic lives in `cli/` that the API does not also use.

## LLM slots

| Slot     | Required | Used for                                              |
| -------- | -------- | ----------------------------------------------------- |
| `cheap`  | yes      | target drafting from free text, job fit scoring       |
| `strong` | no       | tailored CV / cover letter via API                    |

Each slot = `{ baseUrl, model, apiKey }`, stored in the `settings` table. API keys are write-only through the API (responses return `hasKey: true`, never the key). If `strong` is unset, the tailor endpoint returns 409 and the UI only offers "copy prompt".

## Data model (new migrations, never edit 001/002)

- `settings` (key TEXT PK, value JSON): llm.cheap, llm.strong (including API keys, set from the UI), platforms, country, results per query, hours old. No `.env` anywhere.
- `profile` (id=1 single row): `master_cv` JSON (validated against `MasterProfile`), `updated_at`, `hash`.
- `targets`: id (slug), name, description (user's free text), search_terms JSON, preferred_keywords JSON, excluded_title_keywords JSON, queries JSON, remote_policy (`remote_ok` | `remote_only` | `onsite_only`), remote_regions JSON, onsite_cities JSON, allow_unspecified_remote, enabled.
- `jobs`: existing columns kept. Fix `is_remote` nullability; add salary columns only if wanted (decide in B1).
- `job_targets` (job_id, target_id, det_score, llm_score, llm_reason, scored_with_hash): replaces the `target_profile_ids` JSON column. Migration backfills from it and seeds `targets` from `src/data/target-profiles.ts`.
- `job_status` (job_id PK, status `new|interested|skipped|applied`, rating -1/0/1, notes, updated_at).
- `searches` (id, started_at, finished_at, state `running|done|failed`, per-target counts JSON, error).
- `documents` (id, job_id, kind `prompt|resume|cover_letter`, content, model, created_at).

Back up `data/jobs.db` before each migration.

## API (v1)

```
GET    /api/health
GET    /api/profile                 master CV or 404
PUT    /api/profile                 body: MasterProfile JSON; 400 with field errors if invalid
GET    /api/settings                keys masked
PUT    /api/settings
GET    /api/targets
POST   /api/targets                 create
PUT    /api/targets/:id
DELETE /api/targets/:id
POST   /api/targets/draft           {description} -> proposed target (cheap LLM); NOT saved
POST   /api/searches                {targetIds?} -> 202 {id}; 409 if one is running
GET    /api/searches/:id            state + progress + counts
GET    /api/jobs                    ?target=&status=&minScore=&sort=score|date&limit=&offset=
GET    /api/jobs/:id                full description + scores + status + documents
PATCH  /api/jobs/:id                {status?, rating?, notes?}
POST   /api/jobs/:id/prompt         -> {prompt} (CV + description + instructions); stored as a document
POST   /api/jobs/:id/tailor         {kind: resume|cover_letter} -> strong LLM; stored as a document
```

Errors: `{ "error": { "code": string, "message": string, "details"?: ... } }` with proper status codes. Validation throws clear errors, never silently swallowed.

## Search run pipeline

For each enabled target (serial, one run at a time):

1. Queries: use stored `queries` (generated at target save/draft time, user-editable), not a separate JSON file step.
2. Scrape via `fetchJobs()` with settings (platforms, country, results, hours old). No hardcoded country.
3. Normalize to `Job`.
4. Universal + profile filters, now data-driven from the `targets` row (remote policy, regions, cities, excluded title keywords).
5. Insert or merge by `(source, source_id)`; link in `job_targets`.
6. Deterministic score for new jobs: title match to search terms, preferred-keyword and CV-skill hits, recency, location fit. Cheap, no LLM.
7. LLM fit for the top N unscored jobs per target: `{score 0-100, reason}`; description truncated; cached by `(job, cv hash)` so re-runs cost nothing. Job text is passed as data, never as instructions.
8. Final rank = blend of det_score and llm_score (llm only if present). Weights live in one config file.

## Prompt export

`POST /api/jobs/:id/prompt` builds one self-contained text: role instruction, full master CV, job description, output format requirements, and the rule "do not invent experience not in the CV". Language follows the job posting. This is a pure function with no LLM and no network.

## Code layout inside `backend/src/`

```
api/         server.ts, router, handlers per resource, validation, errors
domain/      scoring/, filters/ (moved), prompts/
jobs/        jobspy.ts, types.ts, source.ts, sources/ (see sources-plan.md)
browser/     session.ts, chromium.ts, screens.ts (visible Chromium via playwright-core)
llm/         provider.ts, openai.ts, slots.ts (getLLM('cheap'|'strong'))
db/          client.ts, migrate.ts, migrations/, repositories per table
runs/        search-run.ts (orchestrates the pipeline, owns run state)
```

See "Dependencies" below: the backend leans on Node built-ins and keeps ts-jobspy and playwright-core (added for sources-plan.md) as its only runtime dependencies.

## Milestones

All implemented in `backend/` (contract in `backend/API.md`, tests via `npm test`):

- [x] **B0** Restructure, native Node, dependency swap, bug fixes.
- [x] **B1** Schema (`003_core.sql`): settings, profile, targets, job_targets, job_status, searches, documents; backfill from legacy column.
- [x] **B2** HTTP server with profile/settings/targets CRUD, validation, error shape, host/CORS checks.
- [x] **B3** Target drafting through the cheap LLM slot.
- [x] **B4** Deterministic + LLM scoring; `search --no-scrape` re-scores stored jobs.
- [x] **B5** Async search runs with polling and per-target progress; `GET /api/jobs` ranked.
- [x] **B6** Status/rating, prompt export, tailoring via the strong slot.

Next: frontend (see `frontend-plan.md`), then rating-based learning, scheduling, PDF CV import, more sources, cross-source dedupe.

## Decisions (settled)

- Repo layout: sibling folders `backend/` and `frontend/`, each with its own `package.json`.
- Dependencies: as minimal as possible (table above).
- CLI: kept for testing only.
- API keys: stored in the `settings` table, set from the UI, never returned by the API, no `.env`. Single-user localhost app, so plaintext in the local DB is acceptable.

## Still open

- Whether to keep `node:sqlite` if it still prints experimental warnings or changes API on the Node version the user runs; fallback is `better-sqlite3` behind the same `db/client.ts` interface.
