# ShelfQuest 2026 Phase 4 Progress, AI, and Calm Motivation Report

Status: implementation complete and locally verified on 2026-08-27. Behavioral targets and live visual/browser verification remain release gates.

## Outcome

Phase 4 replaces the reward-first progress journey with one unified Progress destination. The default Overview puts the active goal and last seven days of reading first, pairs reading time with source-linked note capture, and moves points, tiers, themes, and leaderboard access into one collapsed secondary region. Goals and Achievements are views of the same destination rather than competing top-level pages.

AI assistance now appears inside the Reader Notes workspace and the Notes composer. Every updated AI surface exposes the context used, a plain-language privacy boundary, an editable draft, reject and regenerate actions, helpfulness feedback, and explicit failure states. Adding an AI result creates or updates an unsaved note draft; it never saves over original book content or an existing note without a separate user save.

The visual direction follows the frontend-skill's restrained app guidance: typographic hierarchy and dividers replace a dashboard-card mosaic, one emerald product accent carries action and state, and motion is limited to a single optional milestone entrance.

## Unified Progress contract

- `/progress` contains Overview, Goals, and Achievements views with URL-addressable `?view=` state.
- `/goals`, `/achievements`, `/streak`, and `/gamification` resolve into the unified destination while `progress_ai_v2` is enabled.
- The active incomplete goal is the first Overview section and exposes current, target, and percentage values.
- Weekly activity uses the last seven local calendar days and reports minutes, sessions, active days, and source-linked notes.
- All-time books, notes, pages, and streak statistics remain visible independently of reward preference.
- Existing point calculations, tiers, achievements, theme settings, leaderboard behavior, and subscription tiers are unchanged.
- Points, tier, themes, and leaderboard access are grouped in the collapsed “Rewards and extras” disclosure.

## Motivation preference

| Mode | Behavior |
| --- | --- |
| Calm (default) | Quiet milestone notice; continuous reward/confetti/tier motion disabled. |
| Standard | One-time milestone entrance and full secondary reward detail. |
| Off | Reward prompts and the secondary reward disclosure are removed; active goals, weekly activity, and all-time reading statistics remain. |

The choice is stored locally as `shelfquest_motivation_style`, synchronized across mounted surfaces, and reflected on the root document for reward-motion suppression. Functional progress/loading indicators are not disabled.

## Trustworthy AI contract

- Source context is always visible. Reader summaries identify book plus page, chapter, position, or current view; note assistance identifies the current draft; selected-passage tools identify the passage and book when available.
- If context cannot be identified, the UI says “Context unavailable” instead of inventing provenance.
- Privacy copy states exactly what is sent and that book/note content is not changed automatically.
- Reader summaries, Notes draft improvements, PDF passage translation/simplification, and EPUB passage translation/simplification all render into editable textareas.
- Updated outputs provide Reject, Regenerate, and explicit “Add/Use in note draft” actions.
- Helpful/Not helpful controls emit controlled, content-free analytics values.
- Error presentation distinguishes insufficient context, offline/service unavailability, account/privacy restrictions, and quota exhaustion. Quota counts and retry guidance are shown when the server supplies them.
- The legacy Notes enhance action no longer patches a saved note directly; it opens the existing editor with the proposal as an unsaved draft.

## Contextual entry points

- Reader Notes exposes Note and AI summary tabs without unmounting the PDF or EPUB reader.
- PDF summaries extract the visible page; EPUB summaries use the currently rendered chapter text.
- Notes creation exposes “Improve draft with AI” only within the active composer.
- Passage translation and simplification remain attached to selected text, now with the same provenance/edit/reject/regenerate/feedback contract.

## Privacy-safe measurement

| Outcome | Event | Controlled properties |
| --- | --- | --- |
| AI initiation | `ai_action_started` | action, surface, context type |
| Output availability | `ai_output_generated` | action, output type, cached/generated status |
| Save/edit rate | `ai_output_saved`, `ai_output_edited` | save target, edited boolean |
| Helpfulness | `ai_feedback_submitted` | helpful/not-helpful value |
| Rejection | `ai_output_rejected` | action and context type |
| Progress navigation | `progress_view_changed` | destination view |
| Preference adoption | `motivation_style_changed` | Calm, Standard, or Off |

No selected passage, note body, AI output, book title, author, tag, prompt, URL, or source locator is included in these analytics payloads.

## Success criteria

- [x] Current goal and weekly activity are first-order, test-addressable Overview sections.
- [x] Calm is the default and disables continuous decorative reward motion.
- [x] Off preserves goals, weekly activity, and core all-time reading statistics.
- [x] Updated AI outputs identify source context or display an unavailable-context limitation.
- [x] Updated AI outputs can be edited, rejected, and regenerated.
- [x] AI output application targets a draft and requires the normal note-save action afterward.
- [x] Existing saved notes and book content are not silently overwritten by updated AI flows.
- [x] Helpfulness and save/edit instrumentation supports the 70% and +20% release measurements.

The 90% task success, 70% helpfulness, and +20% save/edit improvement are behavioral outcomes. Automated checks prove findability and event/action contracts but cannot substitute for participant or production measurements.

## Rollout and rollback

- `progress_ai_v2` is enabled by default and accepts `off`, `on`, or percentage rollout through `VITE_PROGRESS_AI_V2`.
- `VITE_UX_2026_KILL_SWITCH=on` disables the unified route aliases and contextual Phase 4 Reader/Notes entry points.
- With the flag off, `/progress` falls back to the existing combined Goals/Achievements surface and legacy routes render their original pages.
- The preference and AI draft contracts require no database migration and do not change point calculations, tiers, models, or subscription plans.
- Roll back if Progress task success, AI failure rate, note-save errors, source-context accuracy, or reader stability regresses.

## Verification evidence

| Gate | Result |
| --- | --- |
| Phase 4 utility and component tests | 8/8 passed |
| Off-mode preservation contract | Passed |
| AI provenance and edit-before-draft contract | Passed |
| Targeted ESLint | 0 errors, 0 warnings |
| Production client build | Passed |
| Live browser visual pass | Not run: no browser instance was available in this session |

## Release measurement checklist

1. Run moderated “find your current goal” and “find this week’s activity” tasks at desktop and compact widths; approve at 90% or higher.
2. Confirm Calm and Off behavior on all reward-bearing surfaces and with reduced-motion enabled.
3. Sample AI events after privacy review, confirming that sanitizer drops and content-bearing properties remain zero.
4. Hold the Phase 4 cohort stable for two normal usage cycles, then calculate helpfulness, save/edit, regenerate, dismissal, quota, and failure rates.
5. Exercise PDF page, EPUB chapter, note-draft, insufficient-context, offline, quota, and service-error paths on supported platforms.
6. Complete screenshot-based light/dark and desktop/compact QA before broad rollout; this session had no connected browser surface.

## Non-blocking repository observations

- The production build retains the pre-existing Sentry `startTransaction` export warning, dynamic/static import advisories, and large-chunk advisories.
- Browserslist reports that its local `caniuse-lite` dataset is eight months old.
