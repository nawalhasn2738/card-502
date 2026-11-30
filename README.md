# 502 Card Game

A single-device Expo / React Native card game: one human plays against 1–5 bots.
Gameplay is local, with React Context and `useReducer`; optional completed-game
history uses Cloud Firestore. There is no custom backend server, multiplayer,
voice, chat, or in-app help/tutorial.

Runtime: Expo SDK 58, React 19.3.0, React Native 0.88.1, Expo Router, JavaScript,
and Firebase JavaScript SDK 13.4.0.

## Run locally

Use a supported Node.js release (`^22.13.0`, `^24.3.0`, or `>=26.0.0` as
required by the installed React Native tooling). Verification uses Node 24.14.0
and npm 11.9.0. Clone this repository and run from its root:

```sh
npm ci --legacy-peer-deps=false
npm start
```

The explicit flag overrides machines configured to ignore peer dependencies.
`@react-native/metro-config` is pinned to `0.88.1` as a development dependency
to satisfy Worklets' required peer; its six missing tooling/lock entries are
included. No custom Metro or Babel configuration is needed.

Follow the Expo terminal instructions to open the app in Expo Go. The project
also provides `npm run android`, `npm run ios`, and `npm run web` commands;
platform-specific runtime requirements still apply. When adding Expo/native
packages, use `npx expo install <package>`. See [AGENTS.md](AGENTS.md).

The game can run without Firebase configuration. History saving/loading returns
a readable failure until actual Web configuration is supplied as described below.
Physical-phone startup and live Firebase connectivity still require verification.

## Gameplay

- Standard 52-card deck, 2–6 total players, seven cards per active player.
- Match the discard by suit or rank. Drawing one card always ends the turn,
  even if the drawn card is playable; drawing is allowed when a play is available.
- Twos stack draw penalties by two. Ace of Spades starts a fixed five-card
  penalty; any Ace can pass it on without increasing it. Other Aces have no
  standalone attack.
- Eights skip the next active player, who may counter with an eight or accept
  the skip without drawing. Play stays clockwise; there is no reverse card.
- Jacks are wild and require an explicit suit choice, never a rank demand.
- Pending penalties take priority: only the corresponding two, Ace, or eight
  can respond. Jacks and 7 of Hearts cannot bypass a pending penalty.
- The 7 of Hearts is wild on a normal turn and ends the round immediately.
  Its player's remaining cards still score, and the round winner is protected
  from elimination for that round.
- Emptying a hand also ends the round. Final-card draw penalties are resolved
  before scoring, including accumulated twos; there is no final counter turn.
- Scores accumulate. Non-winning players at 502 or above are eliminated;
  one remaining player wins the game.
- Subsequent round starters use the fewest previous-round points among active
  players. Round one starts with seat 0. Restart resets all players and scores.

| Cards | Points each |
| --- | --- |
| 7 of Hearts, Ace of Spades | 100 |
| Two, eight, Jack | 30 |
| Other Aces | 20 |
| Ten, Queen, King | 10 |
| Three, four, five, six, other sevens, nine | 5 |

The draw pile is replenished from discards except the top card when needed.
See [docs/CONTRACT.md](docs/CONTRACT.md) for state, actions, events, and exact
rule interpretations, including unresolved reference ambiguities.

## Screens and controls

| Route | Source | Purpose |
| --- | --- | --- |
| `/` | `src/app/index.js` | Home, Play vs Bots, Continue game, History |
| `/setup` | `src/app/setup.js` | Human name, 1–5 bots and seat preview |
| `/game` | `src/app/game.js` | Table, opponents, hand, play/draw actions and pause |
| `/results` | `src/app/results.js` | Round points, leftover cards, totals, eliminations and Next Round |
| `/game-over` | `src/app/game-over.js` | Champion, final standings, Play again, Players and Home |
| `/history` | `src/app/history.js` | Latest 50 saved games, scores, dates and loading/empty/error/Retry states |
| `/debug` | `src/app/debug.js` | Development-only testing screen; long-press Home's 502 title |

Tap a glowing card to select it, then press **Play**, or swipe it upward. Jacks
open the suit picker. Draw, Take N, and Accept skip reflect the current state.
Large hands scroll horizontally. Android Back on the table opens pause.

Setup requires a trimmed human name of 1–14 characters. Pause stops bots; Home
preserves the in-memory game for Continue. Reloading or closing the app loses
that game. Firestore history is completed results, not resumable game state.

Direct `/debug` access redirects Home in production. The temporary debug UI still
contains legacy Jack rank-demand buttons, which correctly return
`INVALID/JACK_NEEDS_SUIT`; use its suit buttons instead.

## Architecture and state safety

The UI reads `useGame()` and dispatches actions through the shared Context.
The reducer routes actions to the CommonJS engine; successful transitions return
new states. Rejected actions report `lastEvent: { type: 'INVALID', reason }`.
Invalid starts preserve `null` before a game exists.

Guarded dispatch supplies an `expectedState` snapshot when omitted. The reducer
rejects stale snapshots so queued duplicate actions cannot consume later turns.
Deferred callers must preserve their original snapshot. Human controls also
share a short input cooldown.

Bot scheduling waits 900 ms, is one-shot, and cancels on state changes/unmount.
The table disables scheduling while paused or unfocused. Human elimination does
not stop eligible bot turns. Snapshot checks reject obsolete callbacks after
Restart or Next Round.

Bots choose legal moves deterministically: they counter pending penalties,
prefer attack/skip cards when the next player holds at most three cards, and
otherwise shed the highest-point playable card. A Jack calls the most common
remaining suit, preferring the table suit on ties. Bots use 7 of Hearts only
when no other card is playable and their remaining hand scores at most 20;
otherwise they draw or accept a skip. No network or AI service is involved.

Active-seat traversal skips malformed and eliminated seats. These safeguards do
not validate arbitrary corrupted saved games. Game rules and scoring live in
`src/logic/`; screen helpers derive presentation rather than owning gameplay.
Firebase never becomes the source of truth for the active game.

## Firebase game history

### Configuration

Register a Web app in your Firebase project and paste its Firebase Web
configuration into [src/services/firebaseConfig.js](src/services/firebaseConfig.js).
Supply `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`,
and `appId`. Do not substitute a service-account private key.

**The current template has empty values. Live Firestore saving and retrieval
have not been demonstrated.** Reload after supplying the actual values.
Configuration is read from this file, not environment variables. The submitted
template intentionally remains empty, so each fresh clone needs the actual Web
configuration locally to enable optional history. Never paste service-account
credentials into the app, documentation, or repository.

The intended project is `502-card-game`, using the `(default)` Firestore database
in `asia-south1`; confirm these in Firebase Console. The client uses
`getFirestore(app)` and does not set the database region. Configuration and local
initialization alone do not prove network access or read/write permission.

In Firebase Console:

1. Select the intended project, open Project settings, and register/select a Web
   app. Copy its six Web SDK fields into the local configuration template.
2. Open Build → Firestore Database. Confirm a `(default)` database exists, or
   create it with the intended location. This client does not use Realtime
   Database or a named Firestore database. Do not replace an existing database.
3. Review the deployed rules with the project owner. The current unauthenticated
   client needs reads of `games` and creates of completed-game documents. Do not
   assume production-mode defaults allow this, or broaden all database access.
   No rules are deployed by this repository; any rules decision is manual.
4. Reload the app, finish a game, and inspect the automatically created `games`
   collection. Documents should contain the record fields below and a server
   `finishedAt` timestamp. There is no need to seed a fake result.

Do not enable unrestricted test-mode access as a production security solution.
With public reads/creates, any unauthenticated client can read or submit records;
field validation alone cannot prove an honest result. Stronger trust guarantees
would require additional authentication/server validation outside this project.

### Save and fetch flow

- `firebase.js` reuses the default Firebase app and catches initialization errors.
  It exports `db`, `initializationError`, and `isFirebaseInitialized`. Missing
  configuration leaves `db` as `null` without crashing gameplay.
- `gameRecord.js` validates a completed state and returns `winnerName`,
  `winnerIsBot`, `humanName`, `playerCount`, `rounds`, and `players`. Each player
  contains `name`, `isBot`, `score`, and `eliminated`; players sort by score.
- `useSaveGameHistory()` runs inside the existing root `GameProvider`. It claims
  a finished game synchronously before saving, preventing duplicate attempts
  from re-renders and Strict Mode effect replay. Leaving `gameOver` resets the
  guard for another game. Failures do not retry automatically or block play.
  This is a mounted-session attempt guard, not durable database idempotency.
  Save status is retained internally but is not displayed to the player.
- `saveGame(record)` uses `addDoc()` on `games` and adds `finishedAt` with
  `serverTimestamp()`, overriding any caller-supplied date.
- `fetchGames(limitCount = 50)` reads `games`, orders by `finishedAt` descending,
  and uses `getDocsFromServer()`. Network/offline failures return a failure result
  rather than cached history. Results include document `id`; timestamps become
  native Dates, while missing/invalid dates become `null`.
- Home's History button opens `/history`. That screen calls only `fetchGames()`
  and safely renders records, scores, local dates and loading/empty/error states.

History is a shared collection: there is no authentication or per-user filter.
Review deployed rules in Firebase Console. No rules file is supplied here, and
live rules have not been audited. Public read/create access permits unauthenticated
reads/submissions. Basic field validation cannot establish genuine scores or
winners; this is not a tamper-proof leaderboard.

### Phone and live database checklist

1. Start in Expo Go; confirm Home loads without a red screen.
2. Open History; confirm an empty state or existing records appear.
3. Finish a complete game. Open Console → Firestore Database → Data → `games`;
   exactly one new document should appear with a resolved `finishedAt`.
4. Reopen History. Compare winner/type, human name, player count, rounds,
   every final score and date with Console.
5. Restart or start another game and finish it. Confirm exactly one additional
   document, without duplicating the first after navigation or re-renders.
6. Load the app before enabling airplane mode, then open History. Confirm a
   readable error and Retry; restore connectivity and confirm Retry succeeds.
7. Check small-phone layout, large text, long-list scrolling, rapid actions,
   Android Back and iOS back gestures. History currently has no visible Back/Home
   button, so returning relies on platform navigation.

The optional Firebase bonus remains pending until these live checks pass.

For the rest of the physical-phone acceptance test:

1. Verify launch, Home → setup → table, results → Next Round, Game Over → Play
   again/Players/Home, and Home → History. Expect the intended screen each time.
2. Reject blank/whitespace names; trim a valid name and test 1–5 bots. Expect
   seven cards per active player, correct names/seats, and working Continue.
3. Complete multiple rounds and a full game. Check suit/rank matches, turn-ending
   draws, stacking twos, fixed-five Ace passing, eight counters/acceptance, Jack
   suit selection, and immediate 7 of Hearts completion against the rules above.
4. Compare leftover-card points, final-card penalties, cumulative totals,
   elimination/protected winners and next-round starters. Expect the displayed
   results to match; eliminated seats must stop receiving turns.
5. Pause during a bot turn and wait. Expect no move until Resume, then exactly
   one eligible move. Check Home/Continue, rapid taps and restart for stale moves.
6. On the actual phone, check swipe-to-play versus horizontal hand scrolling,
   long hands, keyboard, safe areas, large text, haptics, sheets,
   Android Back/iOS gestures and animation smoothness. Expect usable controls
   without clipping or duplicate actions. Reload loss of an active game is
   expected because game state is in memory.

## Tests and verification

```sh
npm run test:logic
npm run typecheck
npm run lint
```

The current suite has **83 passing tests**: 35 engine, 10 bot, 27 state/reducer,
and 11 history-record tests. It includes **500 seeded full bot games** across
2–6 players, with a 20,000-move limit per game. Checks include legal actions,
card conservation, independent scoring, penalties, starters and one survivor.
Failures include the seed.

Focused reducer/dispatch/scheduler integration checks:

```sh
node --test --test-name-pattern="^integration:" tests/state.test.js
```

Where Node worker processes are blocked, run all four files without process
isolation:

```sh
node --test --test-isolation=none tests/engine.test.js tests/bot.test.js tests/state.test.js tests/history.test.js
```

The suite uses simulated commits and timers, not mounted React/native lifecycles.
It does not test live Firestore, the mounted autosave hook, or History navigation.
Earlier in-memory behavior checks are supplementary, not extra tests in this suite.
Phone testing is still required.

Typecheck parses this JavaScript project with `allowJs: true`, `checkJs: false`;
it is not comprehensive static typing. SDK 58 recommends newer Expo, Router
and splash-screen releases; these recommendations are reported separately from
dependency-tree correctness. No Expo upgrade is made solely to remove them.

The earlier read-only audit on 1 December 2026 passed 83 tests and typecheck.
It found 43 application lint warnings and a React-hook lint false positive on
Playwright's callback named `use`. The callback is now named `provideDiagnostics`,
preserving the fixture lifecycle without disabling a lint rule. Compiler
migration warnings remain visible in the existing ESLint configuration.

Browser scripts cover setup, gameplay, special cards, scoring, navigation and
responsive interactions:

```sh
npm run test:e2e
npm run test:e2e:phase1
npm run test:e2e:phase2
npm run test:e2e:phase3
npm run test:e2e:phase4
npm run test:e2e:phase5
npx playwright test phase5-interactions.spec.js --grep="pause.*cancels" --repeat-each=5
npx eslint tests playwright.config.js
npx expo install --check
npx expo export --platform all --output-dir dist/submission --max-workers 2
```

Install the configured browser once with `npm run test:e2e:install`. The tests
start their own Expo server on port 8105; keep that port free. The opt-in web
harness is excluded from production. See [tests/e2e/README.md](tests/e2e/README.md)
for the original audits. Generated reports/screenshots are ignored and are not
included in a fresh clone. Browser tests are not native phone tests, and an Expo
JavaScript/Hermes export is not an Android APK or iOS IPA build.

### Final verification — 1 December 2026

| Check | Result |
| --- | --- |
| `npm ci --legacy-peer-deps=false --no-audit --no-fund` | Passed; 879 packages installed from the lockfile |
| `npm ls --all --json` and manifest/lock comparison | Passed; no dependency-tree problems, matching root declarations |
| `npm run test:logic` | 83 passed, 0 failed, 0 skipped/cancelled; includes 500 seeded bot games |
| Full `npm run test:e2e` Chromium suite | 116 passed, 0 failed, 0 skipped, 0 flaky; retries disabled; 20.6 minutes |
| Focused pause/Resume test, `--repeat-each=5` | 5 passed, 0 failed, 0 skipped, 0 flaky; also passed in the full suite |
| `npm run typecheck` | Passed, within the JavaScript scope described above |
| `npm run lint -- --no-cache` | 0 errors, 43 existing warnings |
| `npx --no-install eslint tests playwright.config.js` | 0 errors, 0 warnings across 19 files |
| `npx --no-install expo install --check` | Exit 1: three version recommendations below; no upgrade applied |
| `npx --no-install expo export --platform all --output-dir dist/final-submission-20261201 --max-workers 2` | Passed for web, Android and iOS; exports only |
| Local production-web smoke check | Home/setup/game, Home → History, missing-config error/Retry and `/debug` redirect passed; test observer absent; no page/console errors or failed requests |

Expo currently recommends `expo ~58.1.0` (installed `58.0.26`),
`expo-router ~58.0.33` (installed `58.0.32`), and
`expo-splash-screen ~58.0.15` (installed `58.0.14`). The 19 applicable bundled
native-module requirements in the installed SDK match. No unrelated package
versions were changed to eliminate the recommendations.

Compared with the preceding audit, normal-peer clean installation and dependency
tree validation now pass, the browser result improved from 115 passed / 1 failed
to 116 passed / 0 failed, and the test-tooling lint error is resolved. The pause
test waits for a visible, enabled, actionable Resume control and activates its
locator under the frozen clock, preserving every gameplay assertion.

Remaining diagnostics include the existing results-row Reanimated opacity/layout
animation warning, npm's deprecation notice for the installed ESLint 9.39.5, an
Expo CLI lint-config advisory, and Playwright's slow-file notices. These did not
fail the checks above. Reports, screenshots and exports remain local ignored
artifacts. No live Firestore transaction, physical-device acceptance test or
native APK/IPA build was performed; those results must not be inferred from this
table.

## Code map

| Path | Responsibility |
| --- | --- |
| `src/logic/` | Deck, legal moves, scoring, engine and bot strategy |
| `src/state/` | Reducer, Context, guarded dispatch and input cooldown |
| `src/hooks/` | Bot scheduling, accessibility lifecycle and history autosave |
| `src/services/` | Firebase initialization, record builder and Firestore persistence |
| `src/app/` | Expo Router screens and root providers |
| `src/components/` | Reusable UI and game-table components |
| `src/ui/` | Design tokens and display/haptic helpers |
| `src/screens/DebugScreen.js` | Temporary development testing interface |
| `tests/engine.test.js` | Rule, scoring and validation regressions |
| `tests/bot.test.js` | Bot decisions and 500-game stress test |
| `tests/state.test.js` | Reducer, dispatch, timer and integration regressions |
| `tests/history.test.js` | Record shape, identity, validation and immutability |
| [docs/CONTRACT.md](docs/CONTRACT.md) | State/API contract and rule interpretations |

## Known limitations and rule clarifications

- Opening eights are rejected as legacy behavior; this is not confirmed by the
  reference's explicit rejection list. Other forbidden openers are every Ace,
  two, Jack and 7 of Hearts.
- Round-winner protection takes precedence over the reference's conflicting
  all-players-crossing-502 fallback. Equal previous-round points use seat order.
  Obtain instructor confirmation before treating these as settled requirements.
- No permitted opener returns `NO_OPENING_CARD`; no automatic redeal is invented.
- Sparse player-config arrays can bypass setup validation and throw during
  dealing. The ordinary setup UI creates dense arrays.
- Setup's fallback timer and table flash timers lack explicit teardown cleanup.
  Bot timers do have cancellation and stale-state protection.
- Current Expo Go startup, native gestures/accessibility, small-screen layouts
  after the History addition, and live Firebase behavior remain unverified.
- Active games are in memory only; closing or reloading loses them. Completed
  cloud results do not restore gameplay.
