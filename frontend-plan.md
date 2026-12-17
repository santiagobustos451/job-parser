# Frontend plan (decisions to remember; not started)

The frontend is a separate application that only consumes the backend JSON API described in `PLAN.md`. It must not import backend code or touch the DB.

## Principles

- Plug and play: a first-time user reaches a ranked list without reading docs or editing files.
- Single user, local: no login. Talks to `http://127.0.0.1:<backend port>`; the API base URL is one config value.
- Poll, don't stream: search progress via `GET /api/searches/:id` every ~2s.
- Server is the source of truth. No client-side persistence beyond UI preferences.

## Screens

1. **Setup checklist** (home until complete): 1) cheap LLM configured, 2) master CV uploaded, 3) at least one target. Each step shows done/not done and links to its screen.
2. **Master CV**: upload a JSON file (or paste). Show field-level validation errors from the API (`400 details`). Show a readable preview of what was loaded.
3. **Targets**: list, create, edit. "Describe what you want" textarea calls `POST /api/targets/draft`; the draft fills an editable form (search terms, keywords, exclusions, queries). Location section per target: remote policy, remote-from regions, on-site cities.
4. **Search**: one Search button, per-target progress and counts, disabled while a run is active (API returns 409).
5. **Results (main screen)**: ranked list, best first. Each row: title, company, location, fit score, one-line reason. Filter by target and status. Actions: interested / skip, thumbs up/down.
6. **Job detail**: full description, score breakdown, notes, and two apply actions: **Copy prompt** (primary, always available) and **Generate with API** (shown only if the strong LLM is configured; otherwise a hint to set it up).
7. **Settings**: LLM slots (cheap/strong: base URL, model, key; keys are write-only, show "key saved"), platforms, country.

## Decisions made (design pass done, built in `frontend/`)

- **Stack:** no dependencies and no build step. Static HTML, one CSS file, ES modules, hash router. `npm start` in `frontend/` runs `serve.js` (a small `node:http` static server) on `http://localhost:5173`, which is the origin the backend allows by default. The API address lives in `frontend/config.js`.
- **DOM safety:** `js/dom.js` builds elements with text nodes only (job descriptions are untrusted). Use `fill(el, ...children)` instead of `replaceChildren`, which prints `null` and arrays as text.
- **Look:** cool chalk background, ink text, one cobalt accent used only for actions. Serif (Charter/Georgia stack) for headings and job titles, system sans for the interface, no web fonts. Light and dark via `prefers-color-scheme`. Rows with hairline dividers, no card shadows. Almost no motion (a short toast fade, disabled under reduced motion).
- **The one distinctive element:** the fit gauge, a slim vertical bar at the left of each job row filled to its rank, next to the number. Green at 70 and above, amber at 50 and above, grey below (poor fits are quiet, not red).
- **Layout:** left rail on desktop, top links on mobile. Matches is a ranked list beside a detail pane; on narrow screens the detail stacks under the list.
- **Copy:** sentence case, plain verbs. User-facing names are "Everyday model" (cheap slot) and "Writing model" (strong slot). Actions keep one name end to end ("Copy prompt", "Write with API").
- **Setup flow:** four numbered steps (model, CV, target job, first search), shown until the first three are done; the "Finish setup" rail link then disappears.
- **Skipped jobs:** hidden by default in Matches (client-side filter); the status filter can show them.

## Known gaps

- Only checked in headless Chromium (desktop width and 390px phone width), not Firefox or Safari.
- On phones the job detail appears under the whole list. A back-to-list pattern would be better.
- Keyboard focus is visible and controls are native elements, but there has been no screen reader pass.
- Not possible yet: editing a target's id, reordering targets, re-rating a single job.
- Search progress polls every 2 seconds. There is no cancel button (the backend has no cancel).
- No PDF CV import or CV form editor (JSON upload only).

## Sources and browser window (added with sources-plan.md)

- Settings lists job boards from `supportedPlatforms` (`label`, `available`, `reason`); unavailable boards are disabled with the reason.
- Settings has a "Browser window" section: screen (second/main/each detected display), Chrome/Chromium path, keep open, and an "Open browser window" button (`POST /api/browser/open`), plus "Result pages per search".
- Search shows a note when a selected board needs the browser window, and a "Seen before" column (jobs found again that were already saved).

## Spanish queries and the AI target editor (added with targets-plan.md)

- Target form: "Spanish search queries" field; "Suggest search settings" fills it. The targets list mentions the Spanish query count.
- "Change with AI" block: free-text instruction plus "Suggest changes" and "Add Spanish terms". The proposal fills the form, lists what was added and removed, and can be undone. Nothing is saved until "Save target". It never changes where you can work.

## Saved models (added with models-plan.md)

- Settings has a "Models" section: saved models (generated "Provider / model" labels) with Add, Edit, Test and Remove, plus "Everyday model" and "Writing model" selects that both accept "None". A notice appears when the everyday model is empty; removing a model asks first and says which slot becomes empty.
- Search: a note and a disabled "Replace the ratings" button (under More options) when there is no everyday model; the button asks for confirmation because it replaces ratings.
- Search: the latest search (or one picked with "Show" under Recent searches) is drawn as its stages in order (`js/search-stages.js`): the job boards with what each is doing or gave, then each target with found / fit / new / seen before / rated, then how it ended. The stage a failed search stopped at is marked.
- Matches: job detail shows which model rated it; a model picker sits next to "Write with API" (default: the writing model).
- Targets form: the AI buttons are disabled, with a link to settings, when there is no everyday model.

## Languages (EN / ES / PT)

- `js/i18n.js`: the English sentence in the code is the key (`t('Save')`); `js/i18n/es.js` and `js/i18n/pt.js` hold the translations, with a short glossary at the top of each. A missing key shows the English. `tn` for one/several, `tParts` for a sentence with a link in it, `mark` for lists written at the top of a file.
- The language is chosen under Settings > Appearance, kept in `localStorage` (`lang`) and set on `<html lang>` before the first paint. First visit: the browser's language when it is Spanish or Portuguese, otherwise English. Changing it draws the current page again.
- Only what is read is translated. Stored values, option values, statuses, region names and search words stay as they are, and nothing sent to the API carries the language: searching and matching are the same in all three.
- Backend messages: a few common errors are translated by `error.code` in `js/api.js`; the rest, and anything a model wrote, is shown as it came.
- Check: `node scripts/check-i18n.ts` in `backend/`.
