# Plan: Spanish search terms and the AI target editor

Status: implemented (T1-T4). Live LLM check on the real target pending the user's OK. Companion to `sources-plan.md`. Decisions made: Spanish queries live on the target (`queriesEs`); sources declare which query lists they use (Computrabajo: Spanish then base; JobSpy boards: base only, unchanged); the AI editor changes only search terms and queries, never location rules, `id` or `enabled`; the existing target is not rewritten automatically (the "Add Spanish terms" action upgrades it).

## Problem

A target has one flat list of queries (written for keyword boards, usually English) sent to every source. Computrabajo matches whole phrases in Spanish, so English queries find little. Job titles in Spanish also score low, because `searchTerms` and `preferredKeywords` are English-only and the title filter and deterministic scoring match against them.

## Design

### Data (T1)

- Migration `004_target_spanish_queries.sql`: `ALTER TABLE targets ADD COLUMN queries_es TEXT NOT NULL DEFAULT '[]'`.
- `TargetInput` gains `queriesEs: string[]` (optional in request bodies, default `[]`, cleaned and capped like `queries`: `cleanQueries`, max 10).
- Draft prompt (`target-draft.ts`) returns `queriesEs` and makes `searchTerms`, `preferredKeywords` and `excludedTitleKeywords` bilingual (English and Spanish equivalents), so title matching and filtering work on Spanish listings. A missing `queriesEs` in the LLM output is `[]`, not an error.
- Location rules are untouched.

### Query selection per source (T1)

- `JobSource.queryLanguages: ('base' | 'es')[]` in preference order. `base` = `target.queries`, `es` = `target.queriesEs`. Computrabajo `['es', 'base']`; JobSpy sources `['base']` (no extra calls on rate-limited boards).
- `queriesFor(sets, languages)` returns the ordered, de-duplicated list. `fetchFromSources` takes `{ queries: { base, es }, locations }` and builds each source's plain `FetchRequest` itself, so source code is unchanged. `search-run.ts` passes the target's two lists.
- Cost: Computrabajo runs about twice the queries. The existing shorten-on-empty fallback and the tried-searches memory bound it.

### AI-assisted target editor (T2)

- `POST /api/targets/revise` body `{ target: {name, searchTerms, preferredKeywords, excludedTitleKeywords, queries, queriesEs}, instruction }` (instruction 3-1000 chars). Works on the form's unsaved state, so it serves both new and existing targets. Returns `{ target, changes }` and saves nothing.
- `changes`: per field, `{field, added: string[], removed: string[]}` (name: `{field:'name', from, to}`), computed deterministically in code by case-insensitive comparison, not by the LLM.
- Prompt: current target JSON plus instruction, return the full updated JSON of the same six fields, keep everything the instruction does not touch, no invented roles. Instruction and target text are data, not instructions to the model. Cheap LLM slot, same error mapping as drafting (`llm_bad_output` 502 when searchTerms or queries come back empty).
- Output cleaned with the same helpers as a normal save.
- Out of scope for the editor: `id`, `enabled`, `description`, remote policy, regions, cities.

### Frontend (T3)

- Target form: new "Spanish search queries" field (one per line) next to "Search queries"; "Suggest search settings" also fills it.
- New "Ask AI to change this" block: a text box, a "Suggest changes" button, and a quick "Add Spanish terms" button (canned instruction). The proposal fills the form fields, shows a plain summary of what was added and removed, and offers "Undo" to restore the previous values. Nothing is saved until the user presses Save.
- Targets list line shows the Spanish query count.
- `frontend/js/api.js`: `reviseTarget`.

## Milestones

- **T1** Migration, types, repo, validator, fixtures/seed, draft prompt, `queryLanguages`, `queriesFor`, `fetchFromSources` and `search-run` wiring, tests, `API.md`.
- **T2** `domain/target-revise.ts` (prompt, diff, cleaning), the endpoint, tests with the fake LLM server.
- **T3** Frontend (form field, AI block, list text), formatted with the frontend prettier command, checked in headless Chromium against a throwaway backend with a fake LLM.
- **T4** Docs (`API.md`, `AGENTS.md` layout lines, `frontend-plan.md`). A live revise on the real target needs the user's OK first (it calls the real LLM).

## Prompt tuning log (gpt-oss-20b on Groq, Oct 2026)

The draft prompt produced narrow queries ("Frontend Developer React", "Ventilator nurse", "Technical Project Manager Python") because it asked for "role + one technology". Candidates were run over 6 descriptions x 2 runs each (English, Spanish-written, very specific, long) and scored by the share of queries that are 1-3 words with no technology term.

| Prompt | English queries broad | Spanish queries broad | Failed calls | Notes |
| --- | --- | --- | --- | --- |
| v1 (old: "role + one technology") | 46% | 40% | 0 | |
| v2 (broad rules, no example) | 90% | 76% | 0 | some Spanish in the English list |
| v4 (v2 + worked example + self-check) | 91% | 86% | 2 of 12 | longer prompt, empty/truncated outputs |
| v5 (v2 + English-only + self-check, no example) | 95% | 92% | 0 | adopted |
| v6 (v4 + second example) | not run | not run | | daily token cap reached |

Findings kept in the code: short broad titles, technologies only in preferredKeywords, no worked examples (they lengthened outputs and caused failures on a weak model), a self-check line, `queries` English and `queriesEs` Spanish.

A second narrowing source turned up while reading outputs: `excludedTitleKeywords` silently drops jobs, and the model excluded words such as "Engineer" while querying "Data Engineer". The prompt now restricts exclusions to clearly different professions, and `safeExclusions` (domain/targets.ts) removes level words (senior, lead, ...) and words that appear in the target's own titles and queries, capped at 6. Unit-tested; the revised wording has not been re-run against the live model (Groq daily token limit was used up).
