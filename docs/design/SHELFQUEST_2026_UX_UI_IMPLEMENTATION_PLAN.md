# ShelfQuest 2026 UX/UI Phased Implementation Plan

**Date:** 2026-08-24  
**Audience:** Product, Design, Frontend, QA, Accessibility, Analytics  
**Scope:** Responsive web/PWA UX and UI redesign  
**Status:** Planned

---

## Executive Summary

This plan translates the 2026 ShelfQuest UX/UI audit into a 12–16 week implementation program with staged releases. The north star is not engagement in isolation; it is helping adult readers read, capture knowledge, and return to what they learned.

The implementation prioritizes reading continuity, contextual note-taking, navigation clarity, accessibility, adaptive layouts, a coherent light/dark design system, transparent AI assistance, and calm motivation. Backend, database, AI-model, pricing, and brand changes are explicitly outside the program unless required for compatibility.

---

## 1. Program Goals

1. Reduce the time and effort required to resume reading.
2. Increase successful, source-linked note capture.
3. Simplify navigation around Home, Library, Reading, Notes, and Progress.
4. Meet WCAG 2.2 AA across core workflows.
5. Establish one coherent light/dark design system.
6. Make AI contextual, transparent, editable, and optional.
7. Reduce visual and motivational noise without removing useful progress tracking.
8. Improve the experience without regressing offline reading, synchronization, performance, or existing deep links.

## 2. Measurement Framework

Baseline every metric before major navigation or workflow changes. Targets below are relative unless an absolute threshold is specified.

| Metric | Definition | Program target |
|---|---|---:|
| Weekly Read-and-Retain Rate | Percentage of weekly active users who open a book and save or review at least one source-linked note that week | +10–15% |
| Time to Resume | Median time from authenticated app open to visible reader content | −30%; under 10 seconds in usability testing |
| Resume Task Success | Users who can resume the active book without assistance | ≥90% |
| Note Capture Completion | Started note captures that are successfully saved locally or synced | ≥90%; +20% relative |
| Time to Capture Note | Median time from selecting the note action to confirmed save | Under 20 seconds in moderated testing |
| Navigation Backtracking | Sessions containing repeated shell navigation before reaching the intended destination | −25% |
| Library Task Success | Users who can find, filter, and open a specified book | ≥90% |
| Upload Completion | Valid upload attempts that reach saved book metadata | +15% relative |
| AI Helpfulness | Positive ratings among AI outputs that receive feedback | ≥70% |
| AI Save/Edit Rate | AI outputs edited or saved into user-controlled notes | +20% relative |
| Accessibility | Critical/serious automated issues in core flows | Zero |
| Touch Targets | Primary and icon controls meeting the preferred 44×44px target | 100% |
| Crash-Free Sessions | Sessions without an unhandled error | ≥99.5% |
| Core Web Vitals | p75 LCP, INP, and CLS | LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 |
| Reader Guardrail | Change in successful reading-session starts | No worse than −2% |
| Save Guardrail | Change in note-save failures | No increase greater than 0.5 percentage points |

### Analytics Events

Recommended events include:

- `app_opened`
- `navigation_selected`
- `resume_selected`
- `reader_content_visible`
- `reading_session_started`
- `reading_session_completed`
- `note_capture_started`
- `note_saved_local`
- `note_synced`
- `note_save_failed`
- `book_search_used`
- `book_filter_applied`
- `upload_started`
- `upload_completed`
- `ai_action_started`
- `ai_output_generated`
- `ai_output_saved`
- `ai_output_edited`
- `ai_feedback_submitted`

Instrumentation must never capture book text, note contents, filenames, AI prompt contents, or other private reading data.

## 3. Program Scope

### In Scope

- Responsive web/PWA interface in `client2`
- Design tokens and shared UI components
- Application shell and responsive navigation
- Dashboard and continue-reading experience
- Library, upload, collections, and clippings placement
- Reader controls and contextual notes workspace
- Progress, goals, achievements, and gamification presentation
- AI provenance, controls, states, feedback, and quota presentation
- Light and dark themes
- WCAG 2.2 AA remediation
- Analytics, usability testing, visual regression, and staged rollout
- Compatibility aliases for existing routes and deep links

### Out of Scope

- Database redesign or data migration
- Changes to book, note, or reading-session storage models unless required for UI compatibility
- AI model replacement, model training, or model-quality optimization
- New social, classroom, messaging, or collaboration features
- Pricing, subscription, or entitlement redesign
- Brand-name or logo redesign
- New document formats beyond existing PDF and EPUB support
- Native iOS/Android redesign beyond behavior inherited from the shared responsive client
- Major backend performance work unrelated to the redesigned workflows

## 4. Phase 0 — Baseline, Alignment, and Architecture

**Duration:** 1–2 weeks

### Goal

Create reliable baselines and approve the future information architecture, component contract, and visual direction before changing user-facing workflows.

### In Scope

- Analytics event taxonomy and privacy review
- Baseline dashboard for core funnels
- Current route and deep-link inventory
- Automated and manual accessibility baseline
- Responsive screenshots at 390px, tablet, 1280px, and wide desktop
- Token, component, CSS, motion, and icon inventory
- Low-fidelity prototypes for the five-destination shell
- Moderated tests with 5–8 representative adult readers

### Out of Scope

- Production navigation changes
- Reader refactoring
- Removal of existing routes or styles

### Deliverables

- Approved IA: Home, Library, Reading, Notes, Progress
- Route migration and compatibility map
- Design-system specification
- Analytics dashboard and baseline report
- Prioritized accessibility defect list
- Feature-flag and rollback strategy

### Success Criteria

- At least 95% of core funnel steps have measurable events.
- No event payload contains private reading content.
- At least 80% of usability participants understand the proposed five destinations without explanation.
- All current routes have a documented future destination or compatibility behavior.
- Baselines cover at least two normal usage cycles; low-traffic environments can supplement with moderated task testing.

### Risks and Mitigations

- **Risk:** Existing analytics are incomplete.  
  **Mitigation:** Use task-based usability baselines and synthetic performance data until enough production data accrues.

- **Risk:** Stakeholders disagree about demoting AI or gamification.  
  **Mitigation:** Evaluate navigation with task tests centered on reading continuity and retention rather than preference surveys alone.

- **Risk:** Hidden route dependencies are missed.  
  **Mitigation:** Search source, tests, emails, notifications, and stored links before finalizing the migration map.

## 5. Phase 1 — Accessibility, Mobile, and Design Foundations

**Duration:** 2 weeks

### Goal

Remove critical usability blockers and establish reusable primitives before larger screen migrations.

### In Scope

- Fix the 390px landing-header overflow
- Standardize 44px controls and safe-area spacing
- Replace clickable `div` and `span` elements with native controls
- Associate labels and inputs
- Repair menu and dialog focus behavior
- Add Escape handling and focus restoration
- Normalize global typography
- Consolidate button, input, menu, dialog, sheet, and snackbar primitives
- Define semantic light/dark color and motion tokens
- Reduce nonessential motion and ensure complete reduced-motion behavior
- Choose one functional icon system

### Out of Scope

- Full navigation restructuring
- Dashboard information-architecture changes
- Reader/notes redesign

### Success Criteria

- Zero critical or serious automated accessibility issues in landing, auth, navigation, upload, and dialog primitives.
- Zero horizontal overflow at 320, 360, and 390px.
- All primary and icon controls meet the 44×44px preferred target.
- Every dialog traps focus, supports Escape where appropriate, and restores focus.
- All form errors are programmatically associated and announced.
- Light and dark primitive components meet contrast requirements.
- No new page-local button, field, dialog, or navigation CSS is introduced.

### Risks and Mitigations

- **Risk:** Shared primitive changes visually regress legacy pages.  
  **Mitigation:** Introduce versioned component variants and migrate deliberately rather than globally overriding every legacy selector.

- **Risk:** CSS specificity conflicts make dark mode inconsistent.  
  **Mitigation:** Load semantic tokens once and remove component-level color overrides as each screen migrates.

- **Risk:** Larger controls break dense layouts.  
  **Mitigation:** Reflow or reduce controls instead of shrinking targets.

## 6. Phase 2 — Navigation, Home, and Library

**Duration:** 3 weeks

### Goal

Make resume reading and book discovery the clearest paths through the product.

### In Scope

- Five-destination navigation shell
- Contextual Reading destination
- Shortened account/More utility sheet
- Route aliases for relocated destinations
- Redesigned Home dashboard
- Dominant Continue Reading module
- Empty-library onboarding
- Simplified Library toolbar and responsive filters
- Collections nested under Library
- Upload initiated from Library
- Designed missing-cover state
- Removal of page-level shortcut strips

### Out of Scope

- Internal reader implementation
- Notes workspace refactor
- AI response behavior
- Progress consolidation beyond navigation placement

### Success Criteria

- An active book can be resumed in one action from all primary destinations.
- At 390×844, the active book and Resume CTA are visible without scrolling.
- Median time from app open to reader content falls by at least 30%.
- Resume task success reaches at least 90%.
- Navigation backtracking falls by at least 25%.
- Library find-and-open task success reaches at least 90%.
- Upload completion improves by at least 15% without increasing validation failures.
- Existing deep links redirect or resolve without data loss.

### Risks and Mitigations

- **Risk:** Returning users are disoriented by relocated destinations.  
  **Mitigation:** Use a one-time “Navigation has changed” explanation with direct mappings, not a multi-step tour.

- **Risk:** Reading has no active-book destination.  
  **Mitigation:** Open the Currently Reading filter and present an explicit Choose a Book state.

- **Risk:** Route changes break bookmarks or notifications.  
  **Mitigation:** Preserve aliases for at least one stable release cycle and instrument alias usage before removal.

- **Risk:** Dashboard simplification reduces discovery.  
  **Mitigation:** Keep secondary discovery below the reading and retention modules and measure feature reach.

## 7. Phase 3 — Unified Reader and Notes Workspace

**Duration:** 3–4 weeks

### Goal

Allow readers to capture and revisit knowledge without interrupting or losing their reading position.

### In Scope

- Simplified reader top bar
- Consolidated page, progress, audio, and appearance controls
- Desktop notes inspector
- Mobile notes bottom sheet with defined snap states
- Automatic book and location association
- Selected-text note creation
- Local save, sync, and failure status
- Keyboard and safe-area handling
- Offline note behavior
- Notes hub simplification
- Clippings represented as a Notes filter
- Source navigation from note to reader location

### Out of Scope

- New annotation types
- Collaborative notes
- AI model or summarization-quality changes
- New PDF/EPUB engines

### Success Criteria

- Note capture completion is at least 90% and improves 20% relative to baseline.
- Median note capture takes less than 20 seconds in moderated tests.
- Source-linked note capture requires no more than one initiating action from selected text.
- Reader position restoration succeeds in at least 99.5% of tested sessions.
- Note-save and sync state is visible in 100% of success, offline, pending, and failure cases.
- Opening or closing Notes does not reset zoom, page, location, audio, or session timer state.
- The keyboard and mobile on-screen keyboard do not obscure Save or primary reader controls.

### Risks and Mitigations

- **Risk:** Reader refactoring causes lost position or session data.  
  **Mitigation:** Add restoration tests and persist position before pane/sheet transitions.

- **Risk:** PDF and EPUB behavior diverge.  
  **Mitigation:** Define a shared reader-control interface with format-specific adapters.

- **Risk:** Offline and synchronization states become confusing.  
  **Mitigation:** Use explicit “Saved on this device,” “Syncing,” “Synced,” and “Sync failed” states.

- **Risk:** The mobile sheet competes with OS gestures and the keyboard.  
  **Mitigation:** Test safe-area insets, three sheet states, drag alternatives, and keyboard resize behavior across platforms.

## 8. Phase 4 — Progress, AI, and Calm Motivation

**Duration:** 2–3 weeks

### Goal

Make progress meaningful and AI trustworthy without turning the product into a reward or chatbot dashboard.

### In Scope

- Unified Progress destination
- Overview, Goals, and Achievements views
- Weekly reading and retention insights
- Secondary placement for tiers, points, themes, and leaderboard
- Motivation-style preference: Calm, Standard, Off
- AI context and provenance presentation
- Edit-before-save
- Regenerate and feedback actions
- Quota, privacy, unavailable, and insufficient-context states
- Contextual AI entry points in Reader and Notes
- Selective milestone motion

### Out of Scope

- AI model replacement or retraining
- New leaderboard/social functionality
- Points calculation changes unless required to support the new presentation
- New subscription tiers

### Success Criteria

- At least 90% of task-test participants can find their current goal and weekly activity.
- No continuous reward animation remains in Calm mode.
- Turning motivation Off preserves goals and core reading statistics.
- Every AI output identifies its source context or clearly states that context is unavailable.
- Every AI output can be edited, rejected, or regenerated.
- AI helpfulness reaches at least 70% among rated outputs.
- AI save/edit rate improves at least 20% relative to baseline.
- Original notes and book content can never be silently overwritten by AI.

### Risks and Mitigations

- **Risk:** Provenance metadata is unavailable from the current AI response.  
  **Mitigation:** Show the user-selected context and a truthful limitation state; treat precise passage provenance as a future backend enhancement.

- **Risk:** Existing gamification users perceive the redesign as feature removal.  
  **Mitigation:** Preserve detailed reward views and provide Standard mode while changing only the default hierarchy.

- **Risk:** AI feedback metrics reward agreeable but inaccurate output.  
  **Mitigation:** Pair helpfulness with save/edit, regeneration, dismissal, and source-navigation behavior.

## 9. Phase 5 — Hardening, Rollout, and Legacy Cleanup

**Duration:** 2 weeks plus ongoing measurement

### Goal

Release safely, remove redundant systems, and confirm that the redesign improves reading outcomes without regressions.

### In Scope

- Visual regression suite
- Responsive and device matrix
- Keyboard and screen-reader testing
- Performance profiling
- Error, offline, long-text, and large-library scenarios
- Feature-flagged rollout
- Removal of migrated legacy CSS and components
- Documentation and design-system examples
- Post-launch usability testing

### Rollout Sequence

1. Internal and test users
2. 10% production cohort
3. 25% cohort
4. 50% cohort
5. 100% rollout

Use at least 48 hours of stable guardrail data per stage. If traffic is low, use fixed cohorts and wait for a minimum number of core-task sessions instead of relying only on time.

Suggested flags:

- `shell_v2`
- `home_library_v2`
- `reader_notes_v2`
- `progress_ai_v2`

### Success Criteria

- Weekly Read-and-Retain Rate improves 10–15% after 4–8 weeks at full rollout.
- Reading-session start rate does not decline by more than 2%.
- Crash-free sessions remain at or above 99.5%.
- Note-save failures do not increase by more than 0.5 percentage points.
- Core Web Vitals meet their p75 targets.
- Zero critical/serious accessibility issues remain across core flows.
- No unresolved P0 or P1 usability defect remains.
- Legacy styles are removed only after their production flag reaches 100% and rollback is no longer required.

### Automatic Rollback Conditions

Pause or roll back a phase if any of the following occurs:

- Reader-start success falls by 5% or more for three consecutive days.
- Note-save failure increases by 2 percentage points.
- Crash-free sessions fall below 99.5%.
- Reading position or note content is lost.
- A critical keyboard, screen-reader, or mobile navigation blocker is introduced.
- Core Web Vitals regress by more than 20% without an understood temporary cause.

## 10. Cross-Phase Validation Matrix

Every migrated workflow should be validated against the following conditions.

### Viewports

- 320px narrow mobile
- 390×844 reference mobile
- 600–839px medium/tablet
- 840–1199px expanded/tablet or small desktop
- 1280×720 reference desktop
- 1600px+ wide desktop

### Input and Accessibility

- Touch
- Mouse
- Keyboard only
- Screen reader
- 200% browser zoom
- High-contrast/forced-colors mode
- Reduced motion
- Larger system text where supported

### Product States

- New account and empty library
- Active reading session
- Paused session
- Large library
- Missing covers
- PDF and EPUB
- Offline and reconnecting
- Pending and failed note sync
- AI generating, unavailable, quota-exhausted, and insufficient-context
- Light and dark mode
- Long titles, translated copy, and unbroken text
- Premium and free entitlements

## 11. Ownership and Dependencies

| Workstream | Primary owner | Dependencies |
|---|---|---|
| Product goals and prioritization | Product | Analytics baseline, user research |
| IA and interaction design | Product Design | Route inventory, usability testing |
| Tokens and shared components | Frontend Platform | Approved visual specification |
| Navigation, Home, Library | Frontend Product | Shared components, route map |
| Reader and Notes | Reader/Frontend team | State restoration, offline/sync contracts |
| AI experience | Frontend + AI service consult | Context/provenance availability |
| Accessibility | Frontend + QA/A11y | Shared primitives, device access |
| Analytics | Data/Product Engineering | Privacy review, event taxonomy |
| Rollout and monitoring | Engineering + Product | Feature flags, dashboards, rollback plan |

## 12. Definition of Done

A phase is complete only when:

- User-facing behavior matches the approved responsive design.
- Loading, empty, offline, error, and permission states are implemented.
- Light and dark modes pass contrast review.
- Keyboard and screen-reader behavior is verified.
- Reduced-motion behavior is verified.
- Analytics and guardrails are active.
- Unit, integration, responsive, accessibility, and visual-regression tests pass.
- Existing reading, note, upload, authentication, and offline behavior has not regressed.
- Documentation and component examples are updated.
- The phase has passed its rollout exit gate, not merely been merged.

---

## Recommended Program Sequence

| Phase | Focus | Duration | Primary exit gate |
|---|---|---:|---|
| 0 | Baseline, IA, architecture | 1–2 weeks | Approved IA, baselines, route map, and flags |
| 1 | Accessibility, mobile, foundations | 2 weeks | Accessible shared primitives and no mobile overflow |
| 2 | Navigation, Home, Library | 3 weeks | Faster resume and improved library task success |
| 3 | Reader and Notes | 3–4 weeks | Reliable source-linked note capture without lost state |
| 4 | Progress, AI, motivation | 2–3 weeks | Understandable progress and controllable AI |
| 5 | Hardening and rollout | 2 weeks+ | Guardrails stable through 100% rollout |

