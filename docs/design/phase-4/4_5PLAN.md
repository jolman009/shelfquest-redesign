# Phase 4.5 — ShelfQuest Guide and Meaningful Gamification

## Summary

ShelfQuest should differentiate through an integrated loop:

`Resume reading → complete a meaningful quest → recall or reflect → receive source-grounded guidance → advance`

Competitors already offer the individual pieces: StoryGraph provides recommendations and reading statistics, Bookly emphasizes timers, goals, streaks, and achievements, while Readwise Ghostreader provides document chat, summaries, translation, and cited answers. [StoryGraph](https://www.thestorygraph.com/), [Bookly](https://apps.apple.com/us/app/bookly-book-tracker/id1085047737), [Readwise Ghostreader](https://docs.readwise.io/reader/guides/ghostreader/overview)

ShelfQuest’s differentiator will be the combination: AI acts as an adaptive Quest Guide, while rewards represent verified reading and retention effort—not AI usage.

## Product and UX Changes

### Reading-first Home

- Preserve Continue Reading as the largest element and first primary action.
- Insert one compact “Today’s Quest” strip immediately below it, before Recently Added.
- Show one quest only: title, progress, subtle level/streak context, reward, and one CTA.
- Route reading quests directly into the current book; route recall and reflection quests into the reader’s Guide panel.
- Keep the Resume CTA visible without scrolling at `390 × 844`.

Visual thesis: a quiet literary workspace with one game-like thread running through it, using the existing emerald accent, strong typography, and book artwork rather than a dashboard-card mosaic.

Interaction thesis:

- Calm mode updates progress without decorative animation.
- Standard mode adds one brief completion fill and milestone reveal.
- Reduced-motion disables both.
- No confetti, pulsing counters, continuous animations, or competing Home CTAs.

| Motivation mode | Home behavior |
|---|---|
| Calm | Quest and progress visible; reward metadata subdued |
| Standard | Quest, points, streak, level, and one-time completion motion visible |
| Off | Quest strip and reward prompts hidden; reading goals and statistics remain |

### Quest rules

The server selects quests through deterministic rules; AI personalizes their content but never controls eligibility or rewards.

Priority:

1. No books: open/add a book, with no duplicate bonus.
2. No reading today: read the active book for 15 minutes.
3. Recent session without a source-linked note: capture one reflection.
4. Recent source context awaiting review: answer one recall prompt.
5. Available related notes: connect the current idea to another saved idea.
6. Otherwise: advance the current measurable reading goal.

Defaults:

- One quest per local calendar day.
- One free reroll per day.
- No streak loss or punishment for skipping.
- Focus: 15 bonus points.
- Reflect: 10 bonus points after saving a source-linked note.
- Recall: 10 bonus points after submitting a genuine response; correctness does not affect rewards.
- Connect: 15 bonus points after saving the connection as a source-linked note.
- Existing reading, note, and achievement point values remain unchanged.

### ShelfQuest Guide

- Rename Literary Mentor to ShelfQuest Guide.
- Add canonical `/guide`; preserve `/mentor` as a query/hash-preserving compatibility redirect.
- Keep Guide out of the five primary navigation destinations; expose it through Today’s Quest, Reader, Notes, and the More sheet.
- Replace the generic chatbot-first layout with four contextual actions:
  - Recall: test what the reader remembers from the current or recent passage.
  - Reflect: ask one interpretive question and help refine the response.
  - Connect: relate the passage to selected prior notes or another book.
  - Explain: retain existing summary, translation, simplification, and discussion tools.
- Every result must display its book, page/chapter/position, note source, or “Context unavailable.”
- Responses remain editable, rejectable, regenerable, and saveable only into a user-controlled draft.
- AI generation, rerolls, and opening Guide earn no points.

## API and Data Contracts

### Quest API

Add:

- `GET /api/quests/today?timezone=<IANA zone>`
- `POST /api/quests/:assignmentId/reroll`
- `POST /api/quests/:assignmentId/attempt` for ephemeral recall/reflection responses

Return a `QuestAssignment` contract containing:

- `id`, `localDate`, `type`, `status`
- `title`, `description`, `bookId`
- `target { value, unit }`
- `progress { value, percent }`
- `rewardPoints`
- `cta { kind, route, label }`
- `guideAvailable`, `rerollsRemaining`

Reading and note quests are reconciled against authoritative session and note records. The client cannot declare them complete. Recall completion records only controlled attempt metadata; the response text is not persisted unless the reader explicitly saves it as a note.

Add a `quest_assignments` table with user, book, date, quest type, target, progress, verification type, status, reward, reroll count, completion timestamps, and controlled metadata. Enforce one active assignment per user and local date.

Award quest bonuses through one atomic, idempotent database operation. Store a unique `quest_completed` ledger entry per assignment. Authoritative total points become:

`existing activity-derived points + unique quest bonuses`

Do not retroactively award legacy challenge claims.

### Guide API

Add `POST /api/ai/quest-guide`:

- Request: assignment ID, mode, book ID, locator, explicitly supplied excerpts, optional response.
- Response: prompt, feedback, optional editable draft, provenance array, context status, limitations, and generated/fallback status.
- Validate that assignments, books, notes, and context belong to the authenticated user.
- Do not log excerpts, answers, prompts, titles, or generated text.

### Staged AI memory

For the MVP, send only current/selected context after an explicit action.

Later, add opt-in library memory:

- Require account-level consent plus per-book inclusion controls.
- Add user ownership, source identifiers, locators, deletion state, and RLS to `rag_chunks`.
- Replace the current unscoped semantic-search function with a mandatory authenticated `user_id` filter before indexing private content.
- Support cited cross-library answers, spaced review, and automatically suggested connections.
- Removing a book, note, or consent must delete its indexed chunks.

## Delivery and Rollout

1. **Home and reward integrity — 1–2 weeks**
   - Add the compact quest strip, deterministic selector, assignment persistence, idempotent reward ledger, motivation-mode behavior, and analytics.

2. **ShelfQuest Guide MVP — 2–3 weeks**
   - Rebrand Mentor, add `/guide`, implement Recall/Reflect/Connect, connect Reader and Notes context, and preserve all Phase 4 provenance and edit-before-save controls.

3. **Opt-in reading memory — 3–5 weeks after MVP validation**
   - Secure the RAG schema, add consent/indexing controls, cited library-wide connections, and spaced-review quest selection.

Use separate `home_quest_v1`, `quest_guide_v1`, and `library_memory_v1` flags. Roll out at 10%, 50%, then 100%. The existing global kill switch must restore the current reading-first Home without removing core reading or note functionality.

Analytics may record quest type, surface, status, progress bucket, completion, reroll, AI mode, and helpfulness. It must never record titles, passages, notes, responses, prompts, or AI output.

## Test and Acceptance Plan

- Verify Resume remains the first Home action and visible at compact mobile dimensions.
- Verify Calm, Standard, Off, and reduced-motion behavior.
- Unit-test quest-selection priority, timezone boundaries, reroll limits, and empty-library behavior.
- Server-test ownership isolation, forged completion attempts, idempotent rewards, concurrent claims, and authoritative point totals.
- Integration-test reading-session, note-save, recall-attempt, goal-progress, and quest-completion flows.
- Verify every Guide output has accurate provenance or an unavailable-context state.
- Verify AI responses never overwrite book content or saved notes.
- Verify no private reading content reaches analytics or application logs.
- Before broad rollout require:
  - zero duplicate quest rewards;
  - 100% provenance-state coverage;
  - at least 70% helpfulness among rated Guide outputs;
  - at least 30% completion among started quests;
  - no worse than a 2% regression in Home-to-reader starts;
  - improved source-linked note creation relative to the Phase 4 baseline.

## Assumptions

- The current AI provider and subscription tiers remain unchanged.
- Adults reading for enjoyment, consistency, and retention remain the primary audience.
- The existing Calm default remains.
- User answers are rewarded for thoughtful participation, not AI-judged correctness.
- The existing challenge routes remain available for compatibility while the new quest system becomes authoritative.
- The main UX implementation plan gains this as Phase 4.5 rather than rewriting the completed Phase 4 record.
