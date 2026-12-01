# Expo Web browser tests

One-time setup after npm install:

```sh
npm run test:e2e:install
```

Run the first Chromium smoke tests (starts and stops Expo automatically):

```sh
npm run test:e2e:smoke
```

For manual web inspection, run `npm run web:e2e` and open
http://localhost:8105. Stop that server before running tests: the test runner
intentionally refuses to reuse a server on its dedicated port. Normal development
continues to use `npm run web`.

Run all browser tests with `npm run test:e2e`. Open the HTML report with
`npm run test:e2e:report`.

## Structure and artifacts

- setup: current environment smoke tests (Home, editable setup, game entry).
- gameplay, special-cards, bots, scoring, stability: reserved for upcoming phases;
  empty directories do not represent coverage.
- fixtures/test.js: isolated Playwright page per test and automatic diagnostics.
- helpers/artifacts.js: named screenshots and rendered accessibility snapshots.
- artifacts/results: screenshots, attachments, and traces retained on failure.
- artifacts/html and artifacts/report.json: HTML and machine-readable reports.

Generated artifacts are ignored by Git. Diagnostics capture console messages,
uncaught page errors, transport failures and HTTP responses >=400. Smoke tests
assert no console errors, uncaught errors or failed requests; warnings remain in
attachments. No application error is filtered or mocked away. Assertions run
before fixture teardown, so teardown-time events are diagnostic-only.

The server runs Expo SDK 58 in offline/CI mode (no interactive browser launch).
Offline already selects localhost; do not combine it with --localhost.
One Chromium worker at 390 x 844 keeps Metro startup and screenshots predictable.
The first bundle has a longer navigation timeout. There are no fixed sleep calls,
state injection, rule changes, or retries that could conceal a failure.
Configuration follows https://playwright.dev/docs/test-webserver.

## Inspection and verified baseline

Verified on this workspace: two smoke tests passed in 26.4 seconds. Home, setup
and game screenshots were inspected. Both runs recorded zero console errors,
uncaught exceptions, transport failures and HTTP errors. React DevTools emitted
an informational message. The original startup flags conflicted; the config now
uses --offline alone with a dedicated port.

Rendered accessibility snapshots confirm React Native Web exports role-based
controls, not assumed HTML button tags:

- Home: Play vs Bots. Continue game/New game are conditional on shared state.
- Setup: Back; textbox Your name (placeholder Enter your name, maxlength 14);
  live 14/14 counter after typing Browser Tester; Fewer bots; More bots;
  Deal the cards; default preview shows human, Nova and Blitz (3 players).
- Game: Game menu/Pause; draw pile as Draw a card; Draw and disabled Play;
  hand cards as named buttons (e.g. Ace of Clubs, playable); round, scores,
  counts and hand points. Actual card names vary with the shuffled deal.
- Source-inspected routes: /, /setup, /game, /results, /game-over, /debug.
  Results and game-over were not reached in this smoke phase. Debug is gated
  by __DEV__. There is no in-app help route.

Source architecture: Expo Router screens in src/app; GameProvider with guarded
reducer dispatch; pure CommonJS logic for engine, scoring, legality, and bots.
Card taps select, Play confirms, swipe can play; Jacks use a suit picker.
These interactions were inspected in source, not exercised by these smoke tests.

Existing tests/engine.test.js, bot.test.js and state.test.js contain 67 logic tests
including 500 seeded games, special cards, elimination/winner protection, input
validation, restart/next-round transitions and stale bot timers. They remain
unchanged by this setup task. They do not mount the UI.

This phase does not verify gameplay rules through the browser, card gestures,
round results, bot timing, scoring UI, stability, alternate
viewport layouts, or physical Android behavior. Screenshots are evidence captures,
not approved pixel-comparison baselines. No application code was changed in this
phase, and existing tests/assertions were preserved.


## Phase 1: player setup and validation

```sh
npm run test:e2e:phase1
```

`setup/phase1.spec.js` adds 15 independent browser cases: setup controls, empty
and whitespace names, trimmed custom names, exactly 14 characters, overlong paste
and typing, each of the five bot counts (1-5 bots = 2-6 total players), disabled
boundary controls including keyboard activation, rapid repeated submission,
back/re-entry after a validation error, and a human named Nova. All flows use
real UI actions with no core-flow mocks, injected state, or fixed waits. The
human name is checked in the initial YOUR TURN row, so matching bot text cannot
satisfy the assertion. Each test asserts clean console/error/network diagnostics.

The repeated-submit browser case checks one game navigation, unique player names,
correct total seats and resume continuity. A complementary state test counts calls
to the real engine when duplicate START_GAME actions are queued through the real
guarded dispatcher; it verifies one initialization and no replacement deal.
Browser rendering alone cannot count internal engine calls.

Invalid player counts are tested through disabled UI boundaries (no invented
options). Existing state tests separately reject counts 0, 1 and 7 at the engine
layer. Blank submissions are also followed back to Home to check that Continue
game has not appeared. Defaults remain Nova, Blitz, Echo, Pixel and Atlas;
when the human uses Nova, the existing collision avoidance uses Orion for the
fifth bot.

No Phase 1 production defect was reproduced on the first full browser run.
No application code or rules were changed. This is setup coverage only: game
entry checks player initialization, without playing/drawing cards or testing
bot turns, special cards, scores or round progression.


Final Phase 1 verification: `npm run test:e2e` passed all 17 tests (15 Phase 1
plus the two original smoke tests), with zero failures. `npm run test:logic`
passed all 68 tests (67 existing plus the queued-start regression), including
500 seeded bot games. `npx expo lint` reported 0 errors and 42 existing warnings;
`npx tsc --noEmit` passed. No application defect/root cause or production fix was
identified in this phase. Physical Android behavior remains unverified.


## Phase 2: core gameplay

```sh
npm run test:e2e:phase2
npm run test:e2e
npm run test:logic
```

Fourteen independent Chromium tests cover initial 2/3/6-player deals, selection
and the actual gold border, selection switching/re-taps, invalid-card feedback,
ordinary suit/rank matches, both voluntary draw cases, automatic ordinary bot
play and stuck-bot drawing, rapid actions/stale dispatches, and restart cleanup.
Every committed state observed by the gameplay fixture must contain exactly the
52 original unique card IDs. UI assertions also check hand size, hand points,
pile counts, matching prompts, bot counts, and turn indicators. Phase 1 is intact.

Deterministic fixtures search seeded real engine deals. Special cards are excluded
from ordinary-play scenarios. There is no fake engine, injected hand, disabled bot
scheduler, test-specific bot delay, or rule change. The optional reducer RNG only
feeds existing engine deal/restart APIs. Tests still navigate Home/setup and deal
through real UI controls. Only stale-action probes call the observer dispatcher.
Two additional state tests cover RNG equivalence and observer snapshot isolation/
stale-snapshot protection.

The observer exists only with all three conditions: development mode, web, and
EXPO_PUBLIC_E2E=1. Only Playwright's webServer configuration opts in. It provides
cloned snapshots and a committed-state history, not unrestricted state assignment.
The helper verifies completion of the actual deal transforms before installing
Playwright's clock. The clock then controls the existing 900 ms bot deadline;
animation time is advanced explicitly for UI visibility. Exposed-card hit tests
handle overlapping cards without forced or synthetic clicks.

Confirmed bugs and fixes:

1. Restart on the same human turn retained selection if the fresh deal contained
   the same playable card ID. Selection cleanup depended only on myTurn changing.
   ROUND_START now clears selection, the suit picker, feedback, shake and shuffle
   indicators, alongside the existing flight/flash cleanup.
2. Out-of-turn feedback could say Wait for Nova while YOUR TURN was already shown.
   Its 1800 ms dismissal timer outlived the bot's 900 ms turn. A player change now
   clears feedback so the matching hint updates immediately.

Pre-fix screenshots/traces: artifacts/regressions/restart-selection-before-fix
and artifacts/regressions/stale-turn-feedback-before-fix. Current screenshots,
state histories, console/network diagnostics and failure traces are attached to
the HTML/JSON reports under artifacts. Reports distinguish development-tool info
from errors; tests require zero console errors or failed requests.

Production observer isolation can be checked after a production export:

```sh
npx expo export --platform web --output-dir dist-e2e-production
node tests/e2e/helpers/verify-production.js
```

It was also verified with EXPO_PUBLIC_E2E=1 during export: production Home rendered,
the observer global was undefined, and no observer marker appeared in emitted JS.
Artifacts are saved in artifacts/production. Normal build scripts do not enable
this flag. No physical Android verification is claimed; card swipes, special-card
mechanics, round-end UI and long-session stability remain for later phases.


Final Phase 2 results: 14/14 gameplay browser tests passed; the complete browser
suite passed 31/31 (zero failures, no retries). All 70 logic tests passed,
including the original 500 seeded simulations. No Phase 0/1 test was deleted or
weakened. Expo lint: 0 errors, 44 warnings; new test files: 0 errors/0 warnings;
TypeScript source check passed. Aggregated diagnostics across all 31 browser
cases contain no console errors, page errors, transport failures or HTTP errors.
Production isolation verification also passed after exporting with the test flag.


## Phase 3: special-card audit and regression tests

```sh
npm run test:e2e:phase3
npm run test:e2e
npm run test:logic
npm run typecheck
npm run lint
```

38 independent browser cases cover:

- Four-player 2 chains (2/4/6/8), stacking Ace chains (5/10/15/20),
  accepting penalties, and rejecting unrelated specials in UI and reducer.
- 8 counter chains, accepting a skip without drawing, eliminated-seat traversal,
  and same-player return after an immediate skip.
- Every Jack suit choice, all 13 value options, rank-demand persistence/fulfillment,
  cancellation/reopening, missing/ambiguous-demand rejection, rapid choice
  submission, bot suit choice/following, and Jack-on-Jack.
- 7H wild finishes (including after a Jack call), leftover scoring, winner
  protection above 502, elimination and next-round initialization.
- Terminal 2/AS attacks and counters, terminal 8/Jack/7H, mandatory draws before
  scores/elimination, no response after a round ends, and bot terminal attacks.
- 7H ending pending draws/skips, Jack restrictions under the unchanged flag, drawn counter cards
  staying in hand, rapid duplicate 2 submissions, and restart around special effects.
- Other Aces having no independent draw attack.

The primary reference comparison and unchanged ambiguities are in
[the contract](../../docs/CONTRACT.md#reference-rule-alignment-updated-1-december-2026).

Controlled mid-round positions are loaded through a validated development-web
fixture interface *before* the table mounts, then opened with Home's normal
Continue game control. This avoids carrying unrelated deal animations across
fixture replacement. Every position contains all 52 canonical, unique cards.
The production reducer does not accept fixture actions. Gameplay after fixture
setup runs through the actual UI, engine, reducer and automatic bot scheduler;
only deliberate invalid/stale probes call the observer's dispatcher directly.
Phases 1/2 continue to test real setup and initial dealing unchanged.

The helper waits for actual card geometry to settle before installing the clock.
Suit-sheet cancellation and reopening use normal browser timing/actionability.
For timed Jack/bot cases, the option is proven stable under normal timing before
the clock pauses for the move. Frozen sheet-animation test artifacts were
investigated and corrected in the helper, not labelled as application bugs.

Confirmed application defect: a legal 8 can skip back to the same human, leaving
an earlier invalid-card warning in place because feedback cleanup only detected
player changes. game.js now also clears stale feedback on successful PLAY events.
The regression checks the new matching prompt before the old 1800 ms feedback
expiry; Eight mechanics and scoring were not changed. Pre-fix evidence lives in
artifacts/regressions/phase3-eight-same-turn-feedback (screenshot, trace and error).

One new state test checks fixture card validation, input isolation, stale-version
rejection and the production reducer's refusal to load fixtures. The full logic
workflow still runs the existing 500 seeded bot simulations. Lint comparison
artifacts are phase3-lint-before.json and phase3-lint-after.json: both contain
42 warnings and zero errors, with no new findings. Existing warnings in changed
application files are refs/effect-update compiler diagnostics (game.js: 9,
GameContext.js: 4); gameHarness.js and the new test files have none.

Limitations: Chromium web at the configured phone viewport is not a physical
Android test. The official home page describes a JavaScript multiplayer app;
its written Rules and FAQ, not its hidden implementation, form this audit's
reference. Opening 8, winner/fewest-points wording, all-cross-502 fallback and
final-counter-Ace wording remain documented for confirmation. No speculative
rule change or new house rule was introduced.


Jack timing note: a pause target only 50 ms after reading renderer time raced IPC
latency on this host. The helper now jumps to a roomy future checkpoint while
the human is still choosing and no bot timer exists, then performs the suit
choice and controls its actual bot deadline. pauseAt advances virtual time; it
is not a real sleep. This avoids artificial past-time failures without relaxing
any game assertion. See https://playwright.dev/docs/api/class-clock#clock-pause-at.


Final Phase 3 verification: the complete browser run passed 65/65 with no retries,
failures or skipped tests, including all 34 Phase 3 tests. All 71 logic tests passed,
including 500 seeded full bot games. TypeScript passed. Expo lint had zero errors
and 42 warnings, identical to the fresh pre-change baseline; new test files linted
with zero errors/warnings. All 65 browser diagnostics attachments report no console
errors, page errors, transport failures or HTTP errors. Production Home rendered
without the observer, and emitted JavaScript contained no observer/fixture marker.
The machine-readable result is artifacts/phase3-summary.json. Phase 3 stops here;
no further rule or navigation changes were made and no commit/push/merge occurred.

## Phase 4: scoring, elimination and round progression

Run `npm run test:e2e:phase4` for the 29 scoring/navigation browser tests, or
`npm run test:e2e` for every phase. Both commands start their own opt-in Expo Web
server. Use `npm run test:e2e:report` to open the existing HTML report.

Coverage includes every scoring rank/suit group, mixed six-seat hands, animated
results totals, empty-hand and 7H wins, terminal 2/AS/counter-Ace draws before
scoring, the 501/502/503 boundary, protected winners above 502, simultaneous and
consecutive eliminations, eliminated-human spectating, and sitting-out results.
The suite uses actual Next Round controls on both the overlay and results route,
checks seven-card redeals from a fresh conserved deck, previous-round starter
ties, cumulative scores over two and three actual rounds, fresh champion restarts,
rapid submissions, and Home/Players navigation. Ended games expose no enabled
human play/draw actions and schedule no additional bot moves.

Scores are checked against an independent literal point table, not the scoring
function under audit. The existing every-rank-and-suit logic test also checks all
52 individual values. Every committed browser state is attached and checked for
52 unique canonical cards. Console, uncaught exception and network diagnostics,
screenshots and failure traces use the existing report/artifact directories.

For reproducible multi-round deals, the reducer's existing optional RNG now also
forwards to NEXT_ROUND, and the opt-in test harness seeds that shuffle. Normal
production callers still use Math.random. No scoring, elimination or special-card
rule was changed. One state regression verifies this RNG plumbing, retained
scores and the previous-round starter.

Confirmed defect: the bot champion subtitle claimed "under 502" even when the
bot won with 7H at 502 and was protected from elimination. The screen now says
"Last player standing". The browser regression first reproduced the contradiction
with a 502-point champion and then verifies the accurate explanation. Before-fix
screenshot, trace and failure context are preserved under
`artifacts/regressions/phase4-protected-champion-copy/`.

Initial test-development failures from parent-count selectors, duplicate names
and score labels in retained hidden route screens, and absent spectator actions
were selector assumptions, not application defects. Selectors now select visible
player names and scope totals to their actual row; spectators have no Play/Draw
controls. The scoring assertions remain intact.

The documented opening-8, winner/fewest-points, winner-protection/all-cross-502,
and terminal-counter-Ace ambiguities remain unchanged. In particular a protected
winner can become champion above 502 even if another eliminated player's total
is lower. No lowest-total fallback was introduced. Physical Android lifecycle,
native gestures, hardware back and performance remain unverified by Chromium.

The sitting-out result-row scenario surfaces an existing Reanimated warning that
its static opacity may be overwritten by the entering layout animation. This is
in the unchanged results-row implementation; the OUT label and score remain
correct. It is a runtime warning, separate from the 42 existing lint warnings.
No visual defect was established from the warning alone, so no animation rewrite
was made. One intermediate Metro startup recovered from a disk-cache deserialize
warning by doing its built-in full crawl; subsequent clean startups succeeded.

Final Phase 4 verification (30 November 2026):

| Check | Result |
| --- | --- |
| New Phase 4 browser tests | 29 passed, 0 failed |
| Complete Chromium suite | 94 passed, 0 failed, 0 skipped, 0 flaky; retries disabled |
| Existing browser tests | All 65 passed |
| Logic/regression tests | 72 passed, 0 failed |
| Seeded full bot games | 500 passed (included in the logic suite) |
| TypeScript | Passed; existing allowJs/checkJs:false scope retained |
| Expo lint | 0 errors, 42 warnings; findings identical to Phase 4 baseline |
| Changed application files and new tests lint | 0 errors, 0 warnings |
| Browser diagnostics | All 94 attachments: 0 console errors, page errors, failed requests or HTTP errors |
| Screenshots | 94 captured in the final full run |

The final full run took 19.7 minutes and includes every new Phase 4 scenario.
The confirmed defect and initially blocked selector cases also passed focused
reruns before that complete run. Machine-readable results are
`artifacts/phase4-summary.json` and `artifacts/report.json`; the HTML report is
`artifacts/html/index.html`. Before/after screenshots and the original failing
trace are preserved in the regression directory described above. Lint comparisons
are `artifacts/phase4-lint-before.json`, `phase4-lint-after.json` and
`phase4-test-lint.json`.

Files changed in Phase 4 (earlier-phase working changes were retained):

- `src/app/game-over.js`: accurate champion subtitle, including protected champions.
- `src/state/gameReducer.js`: forward the optional RNG to the existing next-round engine API.
- `src/testing/gameHarness.js`: seed NEXT_ROUND in opt-in development-web tests.
- `tests/state.test.js`: one next-round RNG/score/starter regression (71 to 72 tests).
- `tests/e2e/scoring/phase4.spec.js`: 22 scoring, elimination and progression tests.
- `tests/e2e/scoring/navigation.spec.js`: 7 results, champion and multi-round navigation tests.
- `package.json`: `test:e2e:phase4` script; no dependencies added.
- `playwright.config.js`: 30-minute overall timeout for the expanded full suite.
- `README.md`: Phase 4 command.
- `docs/CONTRACT.md`: document optional next-round shuffle RNG.
- `tests/e2e/README.md`: audit scope, evidence, results, limitations and changed files.

No game-rule, card-value or elimination algorithm change was needed. No commit,
push, merge or branch change was performed. Phase 4 ends here pending review.

## Phase 5: UI/UX, responsiveness and mobile experience

Run `npm run test:e2e:phase5` for the 22 Phase 5 browser tests. The full
`npm run test:e2e` suite now contains 116 tests across Phases 1-5. The existing
Chromium configuration and opt-in canonical fixtures are reused; no testing
dependencies or game rules were added. The overall timeout is 40 minutes for
the larger single-worker run, with retries still disabled.

The viewport audit visits Home, setup, validation, a reduced-height setup,
a six-player table, selected cards, pause, restart confirmation, Jack suit
selection, round completion, results and Game Over. It checks document overflow,
essential control bounds and touch heights at 320x568, 375x812, 430x932,
768x1024 and 1365x900. Each viewport has 12 named screenshots and geometry
attachments. Finite entrance animations and score reveals finish before capture;
intentional looping decoration can continue. These are actual rendered Expo Web
screens, not HTML stand-ins or mocked gameplay.

Additional cases exercise real touch input, Enter/Space card activation, pointer
swipes, horizontal scrolling in a 20-card hand, rapid Play submission, small-screen
draw/penalty/skip actions, keyboard focus, validation, pause/resume bot timing,
replacement confirmation, ten repeated dialog cycles, completed-round Home
navigation and the eliminated-player results treatment after its entrance.

Confirmed findings and fixes:

| Finding and root cause | Fix and regression evidence |
| --- | --- |
| At 320x568 the original game action row ended around y=644: fixed-height table and hand sections exceeded the screen. | Compact spacing, opponent presentation and card/pile sizes on short screens keep actions visible. Small-screen play, draw, penalty and skip tests exercise actual buttons. |
| Six-player round completion pushed Next Round below the small viewport (y=657). | Winner/details scroll inside the existing panel while action controls remain visible. The viewport audit verifies their bounds. |
| Home's decorative fan spring overshot its final bounds and briefly widened the document. | Clamp the fan's animation progress to its final range. All five screen audits assert no horizontal overflow during capture. |
| Confetti drift widened Game Over documents: 375 to 396, 430 to 461, 768 to 803 and 1365 to 1391 in the initial captures. | Clip the decorative confetti layer to its own bounds; no application content is hidden. All viewport audits check Game Over overflow. |
| The name input explicitly removed the browser outline without a replacement focus state; its text control only occupied part of the surrounding field. | Gold focus border, native keyboard-avoidance wrapper and full-height input touch area. Keyboard validation and reduced-height editing/start tests pass. |
| Dim text used #5E6588, giving insufficient contrast for the counter, placeholder and footer. | Change only the dim token to #858DAE. The counter contrast regression passes 4.5:1; captured input-background spot checks are approximately 4.8:1. This is not a full WCAG certification. |
| Card controls exposed button roles but had no working keyboard activation. | Web focus ring, Enter/Space activation and pressed/disabled semantics; native activation action and selected state. Existing taps/swipes and explicit Play behavior remain intact. |
| Keyboard focus could leave pause and reach the table; Escape did not dismiss it. | The shared sheet traps/restores web focus, marks background content inert/aria-hidden and supplies dialog semantics. Tab/Shift+Tab/Escape and ten cleanup/reopen cycles are tested. |
| Closing and immediately reopening replacement confirmation retained two Start new game controls through exit-animation DOM. | Unmount closed interactive sheets immediately, retaining entry animation. Rapid cancellation/reopen/confirmation now uses exactly one working dialog. |
| Small shared buttons were 40/42 pixels tall and compact action labels could exceed their padding budget. | Minimum 48-pixel primary/secondary buttons, with tighter medium-button padding. Viewport and long-label action checks preserve readable labels. |
| Home called a finished round in progress, and Game Over displayed 1 ROUNDS. | State-appropriate completed-round copy and singular/plural round text, verified through real navigation. |

Before-fix screenshots, traces and failure contexts remain under
`artifacts/regressions/phase5-*`. Successful viewport screenshots and geometry
are also collected under `artifacts/phase5-gallery/<width>x<height>/`, with
contact sheets for review. The HTML report keeps the full browser diagnostics
and final screenshots in the existing report structure.

The results-row opacity warning from earlier phases still occurs. The new
regression waits for the score reveal and confirms the previously eliminated
row retains opacity 0.45 and its Out of the game label. No visual defect was
established from this warning, so that animation implementation was not rewritten.
Metro sometimes recovered a stale disk-cache deserialize warning by performing
its built-in full crawl; this did not prevent startup or testing.

Android implementation review:

- The app remains portrait-only, with light status-bar content and the existing
  safe-area provider. Sheets and round overlays now bound their contents around
  the safe-area insets.
- Setup uses KeyboardAvoidingView with padding on native platforms, following
  the SDK 58 edge-to-edge keyboard guidance; confirmation dismisses the keyboard.
- Visible sheets register and remove a native BackHandler listener, so a setup
  confirmation can consume Back. The existing focused game handler still closes
  a Jack selector/menu before opening pause or navigating away.
- Card activation uses the same selection path for gestures, web keyboard and
  native accessibility. No new gesture or alternate rule path was introduced.
- Bot timers remain cancelled by pause/unfocus; effects remove keyboard/Back
  listeners and restore inert/aria-hidden/focus state when a sheet closes.

Browser verification cannot prove Android IME behavior, hardware Back, gesture
navigation bars, notches, font/display scaling, TalkBack, swipe/scroll arbitration
or native animation performance. Those still require the physical phone. Ten
browser dialog cycles and the existing seeded simulations do not constitute a
native memory/heap or device performance profile. Reload still loses the existing
in-memory game; persistence was not added.

Production verification exports with EXPO_PUBLIC_E2E=1 deliberately, then runs
`node tests/e2e/helpers/verify-production.js`. It verifies actual Home/setup/game,
direct /debug redirection, no observer, no excluded feature buttons, and no
console/page/network errors. Emitted JS is separately scanned for observer and
fixture markers. Internal rules documentation and all existing tests are retained.
Sources consulted: Expo SDK 58 reference, its keyboard-handling and safe-area
guides, React Native accessibility/BackHandler docs, W3C contrast/button guidance
and Android's accessible touch-target guidance. No dependency was installed.

Files changed in Phase 5 (prior-phase working changes were preserved):

- `src/app/index.js`: bounded fan animation and completed-round Continue copy.
- `src/app/setup.js`: field focus/target area and native keyboard avoidance/dismissal.
- `src/app/game.js`: short-screen layout and action-label spacing.
- `src/app/game-over.js`: singular/plural round label.
- `src/components/Buttons.js`: minimum small-button height and medium-button padding.
- `src/components/Confetti.js`: bounded decorative animation layer.
- `src/components/Sheet.js`: dialog semantics, bounded scrolling, safe-area sizing and immediate interactive teardown.
- `src/components/game/Hand.js`: compact cards, keyboard/native accessibility activation and focus/pressed/disabled states.
- `src/components/game/OpponentSeat.js`: compact opponent presentation.
- `src/components/game/RoundEndOverlay.js`: pinned actions, scrollable details and safe-area spacing.
- `src/hooks/useSheetAccessibility.js`: new focus/background/Back listener lifecycle helper.
- `src/ui/theme.js`: readable dim-text token.
- `tests/e2e/stability/phase5-audit.spec.js`: five viewport/screen audits.
- `tests/e2e/stability/phase5-interactions.spec.js`: ten interaction/accessibility tests.
- `tests/e2e/stability/phase5-mobile.spec.js`: seven mobile layout/navigation/stability tests.
- `tests/e2e/helpers/verify-production.js`: production route, observer and excluded-feature verification.
- `package.json`: Phase 5 test command.
- `playwright.config.js`: expanded full-suite timeout; retry policy unchanged.
- `README.md`: Phase 5 verification command.
- `tests/e2e/README.md`: audit findings, evidence, platform limits and results.

Generated screenshots, reports, lint comparisons, production checks and preserved
regressions remain in the ignored testing-artifact directories. No scoring,
engine, reducer or existing assertion was changed in this phase.

Final Phase 5 verification (30 November 2026):

| Check | Result |
| --- | --- |
| Phase 5 browser tests | 22 passed, 0 failed |
| Complete browser suite, Phases 1-5 | 116 passed, 0 failed, 0 skipped, 0 flaky; no retries |
| Existing browser tests | All 94 passed |
| Logic/regression tests | 72 passed, 0 failed |
| Seeded full bot games | 500 passed, included in the logic suite |
| TypeScript | Passed; existing JavaScript parsing/checkJs:false scope retained |
| Expo lint | 0 errors, 42 existing warnings; same counts per file/rule, 0 new warnings |
| New/updated browser-test tooling lint | 0 errors, 0 warnings |
| Browser diagnostics | All 116 attachments: 0 console errors, uncaught exceptions, failed requests or HTTP errors |
| Screenshots | 116 automatic screenshots plus 60 named viewport captures |
| Production verification | Home/setup/game work; /debug redirects; observer absent; 0 observer/fixture markers in emitted JS; no excluded feature buttons or console/page/network errors |

| Viewport | Screens checked | Overflow / clipped essential controls |
| --- | --- | --- |
| 320x568 | 12 passed | None |
| 375x812 | 12 passed | None |
| 430x932 | 12 passed | None |
| 768x1024 | 12 passed | None |
| 1365x900 | 12 passed | None |

The final full browser run took 22.0 minutes and includes all 22 final Phase 5
tests. An earlier dedicated Phase 5 run passed 21/21; the completed-round Home
case and final edits passed focused reruns before the complete run. The final
gallery was refreshed from the full run, including settled score reveals and
correct singular-round text. Contact sheets were regenerated from those images.

Artifacts: `artifacts/phase5-summary.json`, `artifacts/report.json`,
`artifacts/html/index.html`, `artifacts/phase5-gallery/`,
`artifacts/phase5-contrast.json`, `artifacts/phase5-lint-before.json`,
`artifacts/phase5-lint-after.json`, `artifacts/phase5-test-lint.json` and
`artifacts/production/verification.json`. The captured input-background spot
check measures approximately 2.83:1 with the old dim token and 4.92:1 with the
new token. The existing Reanimated opacity warning remains as described above;
no new application exception or broken request remains.

No rule/scoring changes, dependency additions, commit, push, merge or branch
change occurred. Phase 5 stops here pending review; physical Android checks
listed above remain unverified.
