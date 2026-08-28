# ShelfQuest 2026 Phase 2 Navigation, Home, and Library Report

Status: implementation complete and locally verified on 2026-08-26. Quantitative outcome gates require the post-release measurement window described below.

## Outcome

Phase 2 makes resuming an active book the dominant Home action and keeps that book one action away from Home, Library, Notes, and Progress through a contextual Reading destination. Library now owns discovery, collections, recommendations, filters, and upload initiation. The migration is protected by route aliases, a one-time relocation notice, cohort flags, and a global kill switch.

The visual direction is a calm editorial reading workspace: book covers provide the visual energy, navigation and controls stay quiet, and secondary discovery follows the resume and retention modules.

## Product and information-architecture decisions

- The five primary destinations, in order, are Home, Library, Reading, Notes, and Progress.
- Reading resolves directly to `/reading/:bookId` when a session is active. Without an active session, `/reading` shows Currently Reading books and an explicit Choose a Book state.
- Account is shortened to a compact trigger. Theme, settings, help, tutorial, and sign-out live in the shared More utility sheet.
- Home starts with a dominant Continue Reading module. Recent books and activity remain below it so simplification does not remove discovery.
- Library owns Books, Collections, For you, and Add book. Upload is an embedded Library subview rather than a primary destination.
- The page-level shortcut strip was removed from Collections. Navigation is supplied by the shell and Library tabs.
- Missing artwork uses the shared `BookCover` designed fallback with stable color variation and title initials.
- The legacy floating session timer is suppressed by the Phase 2 shell because it obscured mobile controls; Reading navigation and the reader toolbar retain resume and session access.
- Functional icons use the Phase 1 Lucide contract. New navigation and page controls compose shared primitives and the shared Phase 2 stylesheet.

## Route compatibility contract

| Previous route | Canonical destination | Compatibility behavior |
| --- | --- | --- |
| `/dashboard` | `/home` | Alias with query string and hash preserved |
| `/read/:bookId` | `/reading/:bookId` | Parameter, query string, and hash preserved |
| `/upload` | `/library?panel=upload` | Existing query keys and hash merged without overwriting the destination panel |
| `/collections` | `/library?view=collections` | Existing query keys and hash preserved |
| `/recommendations` | `/library?view=recommended` | Existing query keys and hash preserved |
| `/profile` | `/settings?section=profile` | Repairs the former missing route and preserves compatible state |

Every alias emits `route_alias_resolved` with route templates only. Aliases remain in place for at least one stable release cycle and must not be removed until usage is below the agreed threshold.

## Resume and discovery measurement

The following privacy-safe event sequences implement the Phase 2 outcome gates:

| Outcome | Event sequence or calculation | Required slice |
| --- | --- | --- |
| App open to reader content | `app_opened` → `reader_content_visible`; median `duration_ms` | Phase 2 flag on versus Phase 0 baseline |
| Resume success | Sessions with `resume_selected` followed by `reader_content_visible` / sessions with `resume_selected` | Source and viewport bucket |
| One-action resume | `navigation_selected` or Home `resume_selected` followed by reader visibility without an intervening navigation event | Primary destination source |
| Navigation backtracking | Destination A → B → A within the agreed short window / navigation sessions | Flag variant and viewport bucket |
| Library find and open | `book_search_used` or `book_filter_applied` followed by `book_open_selected` and reader visibility | Search/filter source |
| Upload completion | `upload_completed` / `upload_started` | `library_upload_panel`, file type, size bucket |
| Upload validation rate | `upload_validation_failed` / Library upload starts | Error code and file-source category |
| Alias retirement | Count and unique sessions for `route_alias_resolved` | Route template |

`reader_content_visible` is emitted only after PDF document load or EPUB rendition display, not when book metadata merely arrives. Search values, titles, authors, filenames, notes, book content, prompts, and full URLs are rejected by the analytics sanitizer. Search telemetry records query length and result count only.

## Success criteria

- [x] An active book is one action from Home, Library, Notes, and Progress through the contextual Reading destination; Home also exposes the direct Resume action.
- [x] At `390 × 844`, the active book and Resume CTA are visible without scrolling in the automated viewport gate.
- [x] App-open, resume-selection, and actual reader-content visibility timings are implemented for the 30% median-time comparison.
- [x] Resume conversion is measurable end to end for the 90% outcome gate.
- [x] Navigation selections and previous route templates support the 25% backtracking comparison.
- [x] Library search/filter, book-open, and reader-visible events support the 90% find-and-open outcome gate; the automated find/open task passes.
- [x] Library-sourced upload start, completion, and validation-failure signals support the +15% completion gate without hiding validation regressions.
- [x] Phase 2 deep links redirect with parameters, query strings, and hashes intact.

The percentage improvements and participant-success thresholds are release outcomes, not values that can be manufactured by local automation. Approve them after at least two normal usage cycles. In low-traffic environments, run moderated resume, destination-finding, Library find/open, and upload tasks until the sample is sufficient; report task completion separately from telemetry rather than combining unlike samples.

## Risks and mitigations

| Risk from the implementation plan | Implemented mitigation |
| --- | --- |
| Returning users are disoriented by relocated destinations | One-time, single-dialog “Navigation has changed” mapping; it waits for first-run setup to finish so modal experiences never stack |
| Reading has no active-book destination | Contextual link opens the active reader; otherwise Reading shows Currently Reading and explicit Library/Add book choices |
| Route changes break bookmarks or notifications | Compatibility redirects preserve parameters, query strings, and hashes and emit alias-usage telemetry |
| Dashboard simplification reduces discovery | Recent books and the reading pulse remain below Continue Reading; Library retains a For you view |

## Rollout and rollback

- `shell_v2` and `home_library_v2` are enabled by default and can be set to `off` independently through `VITE_SHELL_V2` and `VITE_HOME_LIBRARY_V2`.
- Percentage values provide deterministic, non-identifying cohort rollout.
- `VITE_UX_2026_KILL_SWITCH=on` disables all redesign flags and restores the legacy shell, Dashboard, Library, upload, collections, recommendations, and reader route behavior.
- Development-only local overrides remain available for QA. Subject keys are used only for local cohort bucketing and are never emitted in analytics.
- Roll back if resume success, deep-link integrity, upload validation, accessibility, or error-rate guardrails regress. Keep aliases active during rollback.

## Verification evidence

| Gate | Result |
| --- | --- |
| Phase 2 contract and navigation unit suites | 8/8 passed |
| Combined Phase 1 primitive and Phase 2 unit regression | 22/22 passed |
| Complete Phase 2 Chromium suite | 8/8 passed in one final run |
| Critical/serious axe scan on Home, Library, five-destination navigation, and filter sheet | Passed |
| Production client build | Passed |
| Targeted ESLint across Phase 2 implementation and tests | 0 errors, 0 warnings |

The browser suite covers the `390 × 844` Continue Reading gate, one-action contextual Reading from all other primary destinations, deep-link state preservation, empty-library onboarding, Library find/open, responsive filters, critical/serious accessibility findings, and horizontal overflow at 320px and 390px.

## Release measurement checklist

1. Confirm the analytics dashboard receives the Phase 2 events and that sanitizer-drop monitoring remains quiet.
2. Hold the cohort stable for two normal usage cycles; do not change navigation or Home composition mid-window.
3. Compare medians and task conversion with the approved Phase 0 baseline and segment by viewport and flag variant.
4. Run moderated tasks when traffic is insufficient, including at least resume, find destination, find/open a named book, and upload a valid and invalid file.
5. Record the observed percentages in this report before declaring the quantitative Phase 2 exit gate approved.

## Non-blocking repository observations

- The production build retains the pre-existing Sentry `startTransaction` export warning and large-chunk advisories.
- Playwright global teardown retains the pre-existing `books is not iterable` cleanup warning after successful test execution.
