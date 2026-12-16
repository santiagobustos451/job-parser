# Backend API (v1)

Base URL `http://127.0.0.1:3001` (`npm start`, `--port`, `--origin <frontend origin>`). JSON only: bodies need `Content-Type: application/json`. Default allowed browser origins: `http://localhost:5173`, `http://127.0.0.1:5173`.

Errors: `{ "error": { "code", "message", "details"? } }`. Common codes: `invalid_*` (400), `*_not_found` (404), `profile_missing` / `llm_not_configured` / `search_running` / `target_exists` (409), `llm_failed` / `llm_bad_output` (502).

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `{status, setup:{llmCheapConfigured, llmStrongConfigured, profileLoaded, targetCount}}`; drives the setup checklist |
| GET | `/api/profile` | `{masterCv, hash, updatedAt}`; 404 `profile_missing` if none |
| PUT | `/api/profile` | Body = master CV JSON (`identity`, `experience`, `education`, `skills`, `languages`). 400 `invalid_profile` with `details: [{path, message}]` |
| GET | `/api/settings` | `{llm:{models:[{id,label,baseUrl,model,hasKey}], slots:{cheap,strong}}, search, browser, supportedPlatforms:[{id,label,needsBrowser,available,reason?}]}`. Platform ids are job sources (one per JobSpy site, more later); unavailable ones cannot be selected. `label` is generated ("Groq / openai/gpt-oss-20b"); API keys are never returned. Either slot may be null (no model): searches then rank by keywords and the AI features return 409 `llm_not_configured` |
| PUT | `/api/settings` | Partial: `{llm?:{slots?:{cheap?: id\|null, strong?: id\|null}}, search?:{platforms?,country?,resultsWanted?,hoursOld?,llmTopN?,maxPagesPerQuery? (1-10, LinkedIn and browser-driven sources),maxQueries? (1-30, search words each board gets per run)}, browser?:{screen?: "secondary"\|"primary"\|index, executablePath?: string\|null, keepOpen?: boolean}}`. Each slot must be the id of a saved model or null |
| PUT | `/api/settings` (notify) | Also accepts `notify:{telegramToken?, telegramChatId?, digestSize? (1-50), minScore? (0-100)}`. GET returns `notify:{hasToken, telegramChatId, digestSize, minScore}`; the token is never returned |
| POST | `/api/notify/find-chat` | Sets `telegramChatId` to the chat that last wrote to the bot. Returns the public notify settings + `name`. 400 `telegram_not_set` / `telegram_no_chat` / `telegram_failed` |
| POST | `/api/notify/test` | Sends a test message. `{sent:true}` or 400 as above |
| GET | `/api/browser/screens` | `{screens:[{index,x,y,width,height,primary}]}`; `[]` when displays cannot be detected (Linux/X11 only for now) |
| POST | `/api/browser/open` | `{url?}` (http/https only, else 400). Opens the shared browser window and keeps it open until the user closes it. 409 `browser_unavailable` (with reason) if Chromium or `playwright-core` is missing; 500 `browser_failed` if it cannot launch |
| POST | `/api/models` | `{baseUrl?, model, apiKey?}` -> 201 `{id,label,baseUrl,model,hasKey}`. `baseUrl` defaults to OpenAI. 409 `model_exists` for the same provider and model (edit it instead), 400 `invalid_model` |
| PUT | `/api/models/:id` | Partial `{baseUrl?, model?, apiKey?}`. Omitting `apiKey` keeps the stored key. The label follows the new address/model. 404 `model_not_found` |
| DELETE | `/api/models/:id` | 204. Slots that used it become null. 409 `search_running` while a search is running |
| POST | `/api/models/:id/test` | One tiny completion to check address, model and key -> `{ok, label, ms}`; 502 `llm_failed` with the provider's message |
| GET | `/api/targets` | All targets |
| POST | `/api/targets/draft` | `{description}` -> unsaved draft `{name, searchTerms, preferredKeywords, excludedTitleKeywords, queries, queriesEs, description}` via the cheap LLM. Title and keyword lists are bilingual (English and Spanish); `queriesEs` are Spanish search queries |
| POST | `/api/targets/revise` | `{target:{name,searchTerms,preferredKeywords,excludedTitleKeywords,queries,queriesEs}, instruction}` (instruction 3-1000 chars) -> `{target, changes}`, a proposal that is **not saved**. `changes` is `[{field:'name',from,to} \| {field,added[],removed[]}]`, computed in code. Only those six fields can change: never location rules, `id` or `enabled`. 400 on bad input, 502 `llm_bad_output` / `llm_failed` |
| POST | `/api/targets` | Target body (below). Optional `id`; defaults to a slug of `name`. 201 |
| PUT | `/api/targets/:id` | Full replace |
| DELETE | `/api/targets/:id` | 204. Removes the target's job links, not the jobs |
| POST | `/api/searches` | `{targetIds?: string[], scrape?: boolean, rerate?: boolean}` -> 202 run. `scrape:false` only re-scores stored jobs. Jobs that already have a fresh AI rating are not rated again unless `rerate:true`, which re-rates the top `llmTopN` jobs of each target with the current everyday model. 409 if one is running or no CV |
| GET | `/api/searches` | Recent runs, newest first (`?limit`) |
| GET | `/api/searches/:id` | `{id, state: running\|done\|failed, startedAt, finishedAt, error, progress}`; poll every ~2s. `progress.targets[id]` = `{state, fetched, rejectedLocation, rejectedTitle, kept, inserted, existing, scored, llmScored, llmFailed, errors[]}`. The boards are searched once per run for all targets: `progress.fetched` = jobs they returned, `progress.errors[]` = their problems, `progress.sources[]` = one entry per job board `{id, label, status: ok\|empty\|blocked\|failed\|unavailable, jobs, requests\|null, errors, ms}`; `progress.llm` = `ok\|not_configured` |
| GET | `/api/jobs` | `?target=&status=&minScore=&sort=score\|date\|pay\|remote&limit=&offset=`. `status=archived` lists archived jobs, which are left out otherwise. Items: `{job (no description), notes:{eligibility: eligible\|unclear\|away (remote, but may require living there)\|move (office job abroad)\|not_eligible, workMode: remote\|hybrid\|onsite\|"", pay: "USD 2,300-2,500 / month"\|"", payCurrency, payForeign: "yes"\|""}, status:{status,rating,notes}, best:{targetId, rank, detScore, llmScore, llmReason}}`, best first |
| GET | `/api/jobs/:id` | `{job (full), status, scores[] per target (each with `llmModel`, the label of the model that rated it), documents[], archived, application: {appliedOn, stage, stageChangedAt, resumeDocumentId, coverLetterDocumentId}\|null}`. `job.apply` (also in the list) = `{method: email\|company_form\|board\|unknown, url, email, system}`: how to apply, worked out from the links and text when the job is saved |
| PATCH | `/api/jobs/:id` | `{status?: new\|interested\|skipped\|applied, rating?: -1\|0\|1, notes?, archived?: false}` (`archived:false` restores an archived job). Setting `status:applied` logs an application with today's date; taking it back removes the entry unless a stage or document was recorded |
| GET | `/api/applications` | Jobs marked applied, latest first: the `application` fields plus `{jobId, title, company, source, notes}` |
| PATCH | `/api/jobs/:id/application` | `{appliedOn?: YYYY-MM-DD, stage?: applied\|replied\|interview\|offer\|rejected, resumeDocumentId?, coverLetterDocumentId?}` (ids of this job's saved documents, or null) -> `application`. 409 `not_applied` unless the job is marked applied |
| POST | `/api/jobs/:id/prompt` | `{kind?: resume\|cover_letter\|both, asFile?: boolean (default true: prompt asks the model for a .docx/.pdf)}` -> `{prompt, document}` (CV + job + instructions, no LLM) |
| POST | `/api/jobs/:id/tailor` | `{kind: resume\|cover_letter, modelId?}` -> `{document}` via the writing model, or the saved model `modelId`. `document.model` is the label. 409 `llm_not_configured` if no writing model and no `modelId`; 404 for an unknown `modelId` |

Target body: `{name, description?, searchTerms[], preferredKeywords?[], excludedTitleKeywords?[], queries?[], queriesEs?[], remotePolicy?: remote_ok\|remote_only\|onsite_only, remoteRegions?[], onsiteCities?[], allowUnspecifiedRemote?, enabled?}`. `queries` defaults to `searchTerms`. Job boards are queried with `queries` x (`onsiteCities` and/or "Remote"); `remoteRegions` is only used to filter results.

Ranking: `rank` (0-100) = deterministic score alone, or 0.4 x deterministic + 0.6 x LLM fit when the cheap LLM has scored the job. Each run rates the best `llmTopN` jobs per target (by deterministic score) that have no fresh LLM score yet.

## Application forms (P6.4, used by the extension)

- `GET/PUT /api/forms/answers`: `{firstName, lastName, github, portfolio, salaryUsd, salaryArs, noticePeriod, englishLevel, euCitizenship, workCountries: [], custom: [{question, answer}]}`. PUT changes only the keys sent. Salaries are whole monthly amounts.
- `POST /api/forms/answers` `{question, answer}` → 201: saves one answer given in a form, replacing an earlier one to the same question. 400 for passwords, payment details and one-company questions. Ids and personal traits (DNI, gender) are filled only from a saved answer, marked for checking, and never go through a model.
- `POST /api/forms/jobs` `{url}` → `{jobId, jobs}`: the job whose page that is (or null), and the jobs being worked on (interested, or with drafts). The URL goes in the body, so it stays out of logs.
- `POST /api/forms/match` `{jobId?, fields: [{key, kind, label, name, autocomplete, options, multiple?, maxLength}], filled?: [{key, name, label, value}]}` → `{fills: [{key, value, source, check}], open, unknown, reusable: [key], left: [{key, reason, hint?}], notes: [{key, short, note}], wrong: [{key, value}]}`. Code only, no model. `filled` holds the fields of repeated blocks (`posts.0.company`) that already have a value: they tell which past job or degree of the CV each block is about (`notes`), and `wrong` lists dates on the page that differ from the CV.
- `POST /api/forms/recognize` `{fields}` → `{fills: [{key, value, source, check, unsure?, about?}], about: [{key, about, hint?}]}`: the everyday model explains fields no rule knows and points to a detail or saved answer, or gives a short answer from the CV (a list of options for `multiple` fields). `unsure` fills are guesses. It sees the saved questions and the CV without contact details, never the saved values. Fields may carry `context` (nearby text). Empty without a model.
- `POST /api/forms/draft` `{jobId, language?, questions: [{key, label, maxLength, about?}]}` → `{answers: {key: text|null}}`: the writing model, without contact details. 409 `llm_not_configured`, 502 `llm_failed`.
- `POST /api/jobs/:id/files` → `{resume, coverLetter}`, each `{documentId, name, base64}` (PDF of the latest draft) or null.
- `POST /api/jobs/:id/documents/:documentId/pdf` → `{documentId, name, base64}`: one saved CV or cover letter as a PDF (the Download PDF button). 404 for a document of another job or a prompt; 502 `pdf_failed` when no browser can print it.

## Telegram buttons (P6.3)

While the API runs it listens to the bot's buttons (no endpoint). A digest is at most `digestSize` (default 5) messages, one per job, each with Prepare / Skip / Open, between a title with the date and one with how many other matches wait in the app. Prepare drafts the CV and cover letter with the writing model, saves them as documents and sends both as PDFs, with Approve / Redo / Change (language or focus) buttons. Approve only shows where to apply; "I sent it" marks the job applied and records those two documents. Only one running copy of the app can listen to a bot at a time.

Drafts are written one at a time. While any are pending, one pinned message lists what is being written and what waits; it is edited as the queue moves and deleted when it is empty. The queue is saved (`settings` key `bot.queue`) and continues after a restart.

## Stats and learning (P5)

- `GET /api/stats` → `{sources: {<source>: counts}, targets: {<targetId>: counts}, words: [{source, query, runs, fetched, kept, new, saved, interested, applied, skipped, goodMatch, poorMatch, avgScore}], boardRuns: {runs, boards: {<boardId>: {runs, ok, empty, blocked, failed, jobs}}}, labels: {<boardId>: label}, scoring: {defaults, learned: {weights, positives, negatives, learnedAt}|null, positives, negatives, minEach}}`. counts = `{saved, digested, interested, applied, skipped, goodMatch, poorMatch}`. `words`: one row per board and search word (places summed), most kept first; `query` is "" for feeds that take no word; counted from migration 008 on.
- `POST /api/scoring/learn` → `{weights, positives, negatives, separation}`; 409 `not_enough_ratings` under `minEach` of either kind, 409 `profile_missing`. Re-scores every target (keyword score only).
- `DELETE /api/scoring/learn` → 204; back to the default weights, re-scores.
