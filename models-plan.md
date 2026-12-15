# Plan: a library of saved models, assigned to the everyday and writing slots

Status: implemented (M1-M3); M4 not started. Decisions: the model that rated a job is saved with the score, and nothing is re-rated unless the user explicitly asks; a model can be deleted at any time unless a search is running; having no model is allowed (the app prompts the user to add one); labels are generated as `Provider / model`, not typed.

## Why

Today there are exactly two stored LLM configs: `llm.cheap` and `llm.strong`, each `{baseUrl, model, apiKey}` in the `settings` table. Trying another provider or model means overwriting one of them and retyping the key. The user wants to save many models once and pick which one is used for everyday work and which for writing.

## Design

### Data

- `llm.models` in `settings`: array of `{ id, baseUrl, model, apiKey }`. `id` is a slug of the label and stays stable when the model is edited.
- **Label** (not stored, always derived): `Provider / model`, for example `Groq / openai/gpt-oss-20b`. Provider comes from a small host table (Groq, OpenAI, OpenRouter, Ollama, ...); an unknown host is shown as the host itself. Two saved models cannot have the same label (409 `model_exists`; edit the existing one to change its key).
- `llm.slots`: `{ cheap: id | null, strong: id | null }`. **Both may be null.** With no everyday model, the setup checklist and the AI buttons ask the user to add one in settings; searches still run and rank by keywords.
- Old keys `llm.cheap` / `llm.strong` are converted once, in a transaction, the first time settings are read after upgrading. Identical configs (same address, model and key) become one entry used by both slots. The old keys are then deleted. Idempotent, with a unit test.
- Migration `005_llm_model_on_scores.sql`: `ALTER TABLE job_targets ADD COLUMN llm_model TEXT`. When a job is rated, the label of the model that rated it is stored. Tailored documents already store the model in `documents.model`; that now holds the label too.

### Resolution (callers unchanged)

`llm/slots.ts` keeps `tryGetLLM(slot)` and `getLLM(slot)`; they look up `slots[slot]` in the library. Providers gain a `label`. Health keeps `llmCheapConfigured` / `llmStrongConfigured`.

### Rating and switching models

- Switching the everyday model **does not re-rate** anything. Existing scores keep the model that made them and show it ("Rated by Groq / ...").
- Re-rating with the current model is an explicit action: `POST /api/searches` accepts `rerate: true`, which re-rates the top `llmTopN` jobs of each target even if they already have a fresh score. In the UI it is a separate "Rate again with <current model>" button with a confirmation, next to the existing "Re-rate saved jobs" (which still only rates jobs that have no fresh score).

### API (documented in `backend/API.md`; keys stay write-only)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/settings` | `llm: { models: [{id, label, baseUrl, model, hasKey}], slots: {cheap, strong} }` (replaces `llm.cheap` / `llm.strong`) |
| PUT | `/api/settings` | `llm.slots` can be set; each value must be an existing model id or null |
| POST | `/api/models` | `{baseUrl, model, apiKey}` -> 201 with the saved model |
| PUT | `/api/models/:id` | Partial. Omitting `apiKey` keeps the stored key. The label follows the new address/model. |
| DELETE | `/api/models/:id` | Always allowed, except 409 `search_running` while a search is running. Slots that used it become null. |
| POST | `/api/models/:id/test` | One tiny completion so the user can check address, model and key. Only on an explicit click. 502 with the provider's message on failure. |
| POST | `/api/searches` | New optional `rerate: boolean` |
| GET | `/api/jobs/:id` | Each score gains `llmModel` |
| POST | `/api/jobs/:id/tailor` | New optional `modelId` to write one draft with a different saved model |

### Frontend

- Settings: a "Models" section listing saved models (generated label, "key saved"), with Add, Edit, Remove and Test. The form is just address, model name and key, with provider address suggestions. Remove asks for confirmation and says which slots will become empty; it is disabled with an explanation while a search runs.
- "Everyday model" and "Writing model (optional)" selects, both with a "None" choice. A notice appears when the everyday model is empty.
- Search: "Rate again with <label>" button with confirmation.
- Matches: job detail shows which model rated it; a model picker next to "Write with API" (default: the writing model).
- When no everyday model exists, the Target form's AI buttons are disabled with a link to settings (the setup checklist already covers first use).

## Milestones

- **M1** Types, conversion of the old keys (tested), library repo functions, label helper, provider label, slot resolution, migration 005 and storing the rating model, `rerate` in the search run, `seed:dev`, tests.
- **M2** API: settings shape, `/api/models`, test endpoint, `rerate`, `llmModel` in job scores, `modelId` on tailor, `API.md`, API tests with the fake LLM server (no real calls).
- **M3** Frontend as above, checked in headless Chromium against a throwaway backend and a fake LLM.
- **M4** (optional, later) "Load models" from the provider's `/models` list; more address suggestions.
