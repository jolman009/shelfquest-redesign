# ShelfQuest 2026 Phase 1 Foundations Report

Status: implemented and verified on 2026-08-25.

## Outcome

Phase 1 removes the critical usability blockers in the public, authentication, navigation, upload, and modal paths and establishes a reusable primitive contract for later screen migrations. No user workflow or information-architecture destination was intentionally changed.

## Decisions

- Lucide is the functional icon system. Core navigation, authentication, upload, notification, dialog, sheet, and snackbar surfaces no longer depend on Material Symbols or emoji for functional meaning.
- Interactive behavior belongs to native controls. Buttons, links, inputs, selects, and file controls replace clickable `div` and `span` implementations in the Phase 1 core scope.
- The preferred interactive target is `44px × 44px`, represented by `--sq-control-min-size`.
- Modal behavior is centralized in `useModalFocus`: initial focus, Tab and Shift+Tab containment, Escape dismissal, document scroll locking, and trigger-focus restoration.
- Semantic colors, typography, shape, elevation, safe-area, and motion values are defined in `styles/foundations.css`. They bridge to the active Material3 light/dark theme rather than introducing page-local values.
- Reduced motion is a complete global state: non-essential animation is removed and animation/transition durations resolve to zero when the user requests reduced motion.
- New screen work must compose shared primitives. It must not introduce page-local button, field, menu, dialog, sheet, snackbar, or navigation styling.

## Shared component contract

| Concern | Approved implementation | Required behavior |
| --- | --- | --- |
| Button | `Material3/MD3Button` | Native button by default, 44px minimum, visible focus, disabled/loading semantics, reduced-motion ripple behavior |
| Icon button | `components/ui/IconButton` | Required accessible label and 44px square target |
| Field | `Material3/MD3TextField` | Generated or supplied ID, associated label, `aria-invalid`, `aria-describedby`, `aria-errormessage`, announced error |
| Checkbox | `Material3/MD3Checkbox` | Stable `useId` association, required/error state, announced supporting text |
| Menu | `Material3/MD3Menu` and `MD3MenuItem` | Native menu-item buttons, arrow/Home/End keys, Escape, outside dismissal, trigger-focus restoration |
| Dialog | `Material3/MD3Dialog` | Accessible name, focus trap, Escape, scrim dismissal policy, scroll lock, focus restoration |
| Sheet | `components/BottomSheet` | Same modal focus contract as dialog, safe-area padding, optional swipe dismissal |
| Snackbar | `Material3/MD3Snackbar` | Polite status by default, assertive alert for errors, 44px close control, timer cleanup |

The Material3 barrel now exports the dedicated button and dialog implementations. The obsolete inline implementations were removed so imports cannot silently bypass the contract.

## Implemented remediation

- Reworked the landing header breakpoints and compact wordmark/action behavior for 320px, 360px, and 390px widths.
- Added global border-box sizing, normalized typography, safe-area tokens, focus-visible treatment, semantic theme tokens, and complete reduced-motion overrides.
- Converted password visibility controls to labeled native icon buttons.
- Associated authentication and upload validation messages with their inputs and announced errors through live alert semantics.
- Converted the upload dropzone to a non-clickable drop region with a native file input and shared Choose File button; associated Genre and Language labels.
- Consolidated the mobile More menu into the shared bottom sheet and menu-item primitives.
- Consolidated the header user menu into the shared menu primitive.
- Migrated premium, onboarding, notes confirmation, and legacy dialog paths to the shared dialog primitive.
- Removed the redundant mobile navigation FAB from the application layout; its actions remain available in the mobile More sheet.
- Prevented rail destinations and section controls from shrinking below their target size; the rail scrolls when vertical space is constrained.
- Replaced the sheet-wide opacity animation after automated testing showed it created transient text-contrast failures.
- Made the authenticated E2E readiness and overlay handling deterministic for continuously polling pages.

## Verification evidence

| Gate | Result |
| --- | --- |
| Targeted ESLint across Phase 1 implementation and tests | 0 errors, 0 warnings |
| Existing Material3 accessibility suite | 9/9 passed |
| Phase 1 primitive regression suite | 5/5 passed |
| Chromium responsive and axe suite | 10/10 passed |
| Additional authenticated dark-theme axe scan | Passed |
| Production client build | Passed |

The browser suite covers:

- no horizontal overflow on `/`, `/login`, and `/signup` at 320px, 360px, and 390px;
- landing-header and authentication control target sizes;
- zero critical or serious axe violations on landing, login, signup, upload, desktop navigation, and the mobile More dialog;
- authenticated upload/navigation contrast in light and dark themes.

The primitive suite directly verifies dialog focus looping, Escape dismissal, focus restoration, native menu-item semantics, programmatic error association/announcement, snackbar alert semantics, and critical/serious axe results.

## Success criteria

- [x] Zero critical or serious automated accessibility issues in the tested landing, authentication, navigation, upload, and dialog primitive scope.
- [x] Zero horizontal overflow at 320px, 360px, and 390px on the public core surfaces.
- [x] Primary and icon controls in the Phase 1 core scope use the 44px preferred target contract.
- [x] Shared dialogs and sheets trap focus, support Escape, and restore focus; custom Phase 1 dialog paths were migrated.
- [x] Authentication and upload form errors are programmatically associated and announced.
- [x] Light and dark primitive/navigation/upload surfaces pass the critical/serious contrast scan.
- [x] No new page-local button, field, dialog, sheet, snackbar, or navigation stylesheet was introduced. New rules live in the shared foundation or existing primitive stylesheets.

## Non-blocking repository observations

- The production build still reports a pre-existing Sentry `startTransaction` export warning and large-chunk advisories.
- Playwright teardown reports a pre-existing `books is not iterable` cleanup warning after otherwise successful runs.
- The existing axe/jsdom suite logs the known jsdom canvas `getContext` limitation while still passing all assertions; the Chromium axe suite provides the computed-style coverage.
