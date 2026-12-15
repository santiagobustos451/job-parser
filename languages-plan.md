# Plan: search languages instead of a fixed Spanish list

Status: proposed, not started. Replaces the `queriesEs` / "Add Spanish terms" approach of `targets-plan.md` with a general language setting. Decisions already made by the user: skip-title keywords stay as they are (the user prunes oversteps by hand); the "Add Spanish terms" button goes away; English and Spanish are supported by default; other languages can be added later, with their prompts translated by hand.

## Goal

"Search for jobs in these languages" is a setting. For each selected language the app asks the model for search terms written the way job postings in that language word them, and the boards are searched with all of them. Adding a language later means adding one small file, not changing the pipeline.

## Design

### Language packs (code, not data)

`backend/src/domain/languages/` with one file per language and a registry (`index.ts`, `listLanguages()`, `getLanguage(code)`). A pack holds everything that differs per language:

```ts
type LanguagePack = {
  code: 'en' | 'es' | string;   // stored in settings and targets
  label: string;                 // "English", "Español" (shown in the UI)
  /** How job titles are worded in postings, with 3-4 plain examples. Goes into the prompts. */
  titleStyle: string;
  /** Words that must never become title exclusions (senior, junior, ...). */
  levelWords: string[];
};
```

- `en.ts`, `es.ts` ship by default (the Spanish pack carries the Latin American wording guidance and the examples that tested well: "Gerente de Proyectos", "Analista de Datos").
- Adding a language = copy `es.ts`, translate `titleStyle` and `levelWords`, add one line to the registry. The settings page lists registered languages automatically. The user can ask for packs for more languages and they are translated by hand, once.
- The prompts themselves stay in English with the pack inserted, because the weak models follow English instructions best; only the examples and wording notes are in the target language.

### Data

- Setting `search.languages: string[]` (default `['en', 'es']`, at least one, only registered codes). The first entry is the primary language.
- Target: `queries` and `queriesEs` become one field, `queriesByLanguage: { en: string[], es: string[], ... }`. Migration `006_target_queries_by_language.sql` adds the column, backfills it from the two old columns (`json_object('en', json(queries), 'es', json(queries_es))`), then drops the old columns (SQLite 3.53 supports `DROP COLUMN`). DB backup first, per AGENTS.md.
- `searchTerms`, `preferredKeywords` and `excludedTitleKeywords` stay single lists that hold the words of all selected languages, as today.

### Generating a target (two steps)

1. **Primary language**: the existing draft prompt, now built from the primary language pack, from the description. Returns `name`, `coreRole`, `searchTerms`, `preferredKeywords`, `excludedTitleKeywords`, `queries` (for that language).
2. **Each other selected language**, in parallel: a short localize prompt that gets the primary-language result and asks for that language's titles and queries ("write the equivalents as postings in {language} word them"), returning `searchTerms`, `preferredKeywords` and `queries` for that language. Working from the English result keeps the languages consistent instead of inventing different roles per language.
3. Results are merged: lists are unioned and de-duplicated, `queriesByLanguage[code]` is set per language, and exclusions go through the existing `safeExclusions` guard (extended with every pack's `levelWords`).

Costs one model call per selected language (two by default).

### Searching

- `JobSource.queryLanguages` becomes `languageOrder: string[]`, a preference order only. Computrabajo `['es', 'en']`, JobSpy sites `['en', 'es']`.
- `queriesFor(target.queriesByLanguage, enabledLanguages, source.languageOrder)` returns the selected languages in the source's preferred order, de-duplicated. All selected languages run on all boards. (Trade-off below.)
- A target with no queries in a selected language simply contributes nothing for it, and the form says so.

### API

- `GET /api/settings`: `search.languages` and `supportedLanguages: [{code, label}]`. `PUT /api/settings`: `search.languages` validated against the registry.
- Targets: body and response use `queriesByLanguage`. Unknown language codes are rejected; languages not currently selected are kept as stored.
- `POST /api/targets/draft`: returns the merged draft with `queriesByLanguage` for every selected language.
- New `POST /api/targets/localize` `{ target, language }`: writes the terms and queries for one language from the target's existing terms, for filling a language that is missing (for example after turning Spanish on for an old target). Returns a proposal like revise does; nothing saved.
- `POST /api/targets/revise`: editable fields use `queriesByLanguage`; `changes` entries carry the language (`{field: 'queries', language: 'es', added, removed}`).

### Frontend

- Settings, Search section: "Search for jobs in these languages", one checkbox per registered language, at least one required, with help text that every selected language is searched on every board (more searches, slower, more calls on rate-limited boards). The first language is used to read the target description.
- Target form: one "Search queries (English)" / "(Español)" field per selected language instead of the two fixed fields. A language that is selected but empty shows a small "Fill in with AI" button (the `localize` endpoint). "Suggest search settings" fills every selected language. The "Add Spanish terms" button is removed; the "Change with AI" box stays and summarises changes per language.
- Targets list line: counts per language.

## Milestones

- **L1** Language packs and registry, prompt builders (draft for the primary language, localize), `safeExclusions` using all packs, unit tests with a fake LLM.
- **L2** Migration 006, types, repo, validator, settings (`search.languages`, `supportedLanguages`), `queriesFor` and source `languageOrder`, search run, draft pipeline, `localize` endpoint, revise changes, API tests, `API.md`.
- **L3** Frontend: settings checkboxes, target form per-language fields and "Fill in with AI", list text, removal of "Add Spanish terms". Checked in headless Chromium with a fake LLM.
- **L4** One live check on the local Qwen model: draft a target in both languages and one `localize` call (about 3 calls; slow on this model, around 80 s each).

## Trade-offs and open points

1. **Cost on JobSpy boards.** Selecting two languages doubles the searches on Indeed and LinkedIn too, and those scrapers are the slow, rate-limited ones. The setting is global, so the alternative is a per-board language list; I recommend starting global, since unticking Spanish is one click.
2. **Dropping the old columns** makes the migration one-way. The backup exists and nothing else reads them. Recommended.
3. **Existing targets** keep working: their English queries and Spanish queries move into `queriesByLanguage` automatically. Nothing is regenerated unless the user asks.
