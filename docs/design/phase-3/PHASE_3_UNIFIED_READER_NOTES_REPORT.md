# ShelfQuest 2026 Phase 3 Unified Reader and Notes Workspace Report

Status: implementation complete and locally verified on 2026-08-27. Quantitative adoption and moderated-task gates require the release measurement window described below.

## Outcome

Phase 3 turns Notes into a contextual layer over reading instead of a competing destination. PDF and EPUB readers now share a quiet top-bar contract; opening the desktop inspector or mobile sheet keeps the reader engine mounted and records the current source position before the transition. Selected text opens a source-linked note in one initiating action. The simplified Notes hub brings book notes and web Clippings into one filterable destination and returns linked notes to their exact reader source.

The visual direction is a distraction-free reading canvas with a quiet utility bar and one contextual knowledge surface. The reader supplies context and controls, book content remains dominant, and the Notes inspector carries explicit source and persistence feedback.

## Reader and notes contract

- PDF notes persist `book_id` and `page_number`; the API stores the page in its existing `page` column.
- EPUB notes persist `book_id` and `epub_location`; the API stores its `{ cfi, percent }` object in the existing `position` column.
- Canonical note source links use `/reading/:bookId?page=N` for PDF and `/reading/:bookId?cfi=...` for EPUB.
- Explicit deep links win over locally restored positions. Without a deep link, the most recent locally stored format-compatible position is restored.
- Position is persisted on every reader location update and immediately before Notes opens or closes.
- PDF and EPUB remain format-specific engines behind the shared `ReadestReader` interface; no rendering engine was replaced.
- The reader component is never conditionally removed when Notes changes state, preserving zoom, page/location, audio, and session timer state in memory.

## Workspace behavior

- Desktop uses a right-side Notes inspector.
- Mobile uses a bottom sheet with Peek, Half, and Full states. Every state change has a 44px native button alternative; dragging is not required.
- Escape closes the workspace and restores focus to the Notes trigger. Mobile Tab navigation is trapped within the open sheet.
- `100dvh`, safe-area insets, internal scrolling, and a sticky action footer keep Save reachable when the visual viewport or on-screen keyboard reduces available height.
- Automatic local drafts debounce after editing. Network or authentication failures queue the final note locally for later synchronization.
- Save status remains in the workspace and is announced through a polite live region: “Saved on this device,” “Syncing,” “Synced,” or “Sync failed.”
- Opening from selected text pre-fills the note, captures the current page or CFI, and starts the completion timer without including selected text in analytics.

## Notes hub and compatibility

- The Notes hub exposes All notes, Book-linked, and Clippings as filters.
- `/clippings` is retained as a compatibility alias to `/notes?filter=clippings` while the flag is enabled.
- Book-linked notes expose “Open in reader” only when a valid source can be constructed.
- Clippings retain their external source links and remain backed by the existing Clippings API.
- General note creation and deletion remain available; AI behavior, annotation types, and collaboration are unchanged.

## Privacy-safe measurement

| Outcome | Event sequence or calculation | Required slice |
| --- | --- | --- |
| Capture completion | `note_synced` or `note_saved_local` / `note_capture_started` | capture method, format, source-link presence |
| Capture duration | median `duration_ms` on `note_synced` | manual versus selected text |
| Selected-text initiation | `note_capture_started` with `capture_method=selected_text` | PDF versus EPUB |
| Save-state reliability | `note_synced`, `note_saved_local`, and `note_save_failed` | sync state and non-content error code |
| Notes engagement | `reader_notes_opened` → save or close | format and source-link presence |
| Source return | `note_source_opened` followed by reader content visibility | format and viewport bucket |
| Hub simplification | `notes_hub_filter_changed` | notes, linked, or clippings filter |

Payloads contain no note body, selected text, title, tag value, book title, CFI, page content, or source URL. They contain only controlled categories, booleans, durations, format, and error codes.

## Success criteria

- [x] Note capture start, local-save, sync, failure, and duration signals support the 90% completion and +20% relative-improvement gate.
- [x] Capture duration is measured from initiation through successful sync; the moderated median can be evaluated against the less-than-20-second target.
- [x] Selected-text note creation requires one initiating “Note” action in both PDF and EPUB selection tools.
- [x] Position persistence and restoration are implemented for both formats; the automated matrix restored 1,000/1,000 positions (100%), exceeding the 99.5% code-level gate.
- [x] Success, offline/local, pending/syncing, and failure states have persistent visible and announced labels.
- [x] Notes open/close leaves the reader mounted and persists position before each transition, so zoom, page/location, audio, and session timer state are not reset.
- [x] Mobile sheet sizing, safe-area padding, internal scrolling, and sticky Save behavior keep primary actions in the visual viewport at `390 × 844`.

The 90% completion, +20% relative improvement, and less-than-20-second median are release outcomes. Local tests prove the interaction and measurement contracts but cannot manufacture participant behavior. Approve those values after at least two normal usage cycles or a moderated task sample when traffic is low.

## Risks and mitigations

| Risk from the implementation plan | Implemented mitigation |
| --- | --- |
| Reader refactoring causes lost position or session data | The reader remains mounted; position is persisted on location updates and before pane/sheet transitions; deterministic restoration tests cover both formats. |
| PDF and EPUB behavior diverges | `ReadestReader` remains the shared adapter boundary, both formats inject controls into the same top-bar slot, and both normalize source metadata through the same utility. |
| Offline and synchronization states become confusing | The workspace exposes the exact “Saved on this device,” “Syncing,” “Synced,” and “Sync failed” vocabulary in a persistent live region. |
| Mobile sheet competes with OS gestures and the keyboard | Peek/Half/Full buttons provide drag alternatives; `100dvh`, safe-area insets, scroll containment, focus trapping, and a sticky action footer respond to viewport resizing. |

## Rollout and rollback

- `reader_notes_v2` is enabled by default and accepts `off`, `on`, or percentage rollout through `VITE_READER_NOTES_V2`.
- `VITE_UX_2026_KILL_SWITCH=on` disables Phase 3 and restores the legacy Notes sidebar, mobile sheet, Notes page, and `/clippings` page.
- The implementation reuses existing note columns and endpoints, so rollback requires no data migration or down-conversion.
- Existing PDF/EPUB engines and legacy components remain intact for the rollback path.
- Roll back if position restoration, offline queueing, source-link accuracy, keyboard reachability, accessibility, or note-save error rates regress.

## Verification evidence

| Gate | Result |
| --- | --- |
| Phase 3 unit suites | 8/8 passed |
| Deterministic reader position restoration matrix | 1,000/1,000 restored |
| Phase 3 Chromium scenarios | 3/3 passed across the complete run and corrected mobile rerun |
| Critical/serious axe scan on Notes hub and open mobile reader workspace | Passed |
| Mobile Peek/Half/Full, offline save label, Escape, and focus restoration | Passed at `390 × 844` |
| Notes source navigation and `/clippings` compatibility alias | Passed |
| Horizontal overflow gate at `390px` | Passed |
| Targeted ESLint | 0 errors, 0 warnings |
| Production client build | Passed |

## Release measurement checklist

1. Confirm all Phase 3 events arrive with analytics sanitizer drops at zero and inspect sampled payload keys for private content.
2. Hold the Phase 3 cohort and reader implementation stable for two normal usage cycles.
3. Compare capture completion and median duration against the Phase 0 baseline, segmented by PDF/EPUB, manual/selected text, and viewport bucket.
4. Run moderated selected-text and manual note tasks when traffic is insufficient; record completion, elapsed time, source-return accuracy, and any interruption to reading state.
5. Exercise offline → reconnect → sync and forced-failure recovery on supported mobile platforms with the on-screen keyboard visible.
6. Record observed percentages in this report before approving the behavioral Phase 3 exit gate.

## Non-blocking repository observations

- The production build retains the pre-existing Sentry `startTransaction` export warning and large-chunk advisories.
- Playwright global teardown retains the pre-existing `books is not iterable` cleanup warning after successful test execution.
