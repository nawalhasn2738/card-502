Group members:

Nawal Hassan 22i-2428
Fizza Ali 22i-8787

Section: B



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
- Twos stack draw penalties by two. Ace of Spades adds five cards to an Ace
  penalty; every counter-Ace adds another five (5, 10, 15, 20...). Other Aces have no
  standalone attack.
- Eights skip the next active player, who may counter with an eight or accept
  the skip without drawing. Play stays clockwise; there is no reverse card.
- Jacks are wild and require exactly one valid suit or value (rank) demand.
  The picker offers four suits and a horizontally scrollable row of all 13 values.
  A demand persists through drawing and is cleared by the next non-Jack play;
  another Jack replaces it. Both/neither demand is rejected with `JACK_NEEDS_DEMAND`.
- Pending penalties take priority: only the corresponding two, Ace, or eight
  can counter. Jacks remain restricted by the existing `jackPlayableOnPenalty`
  flag. The 7 of Hearts overrides pending draws/skips and suit/value demands.
- The 7 of Hearts is always playable and ends the round immediately, cancelling
  any unresolved penalty or skip without drawing the outstanding cards.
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

### Configurable rule flags

The flags in `src/logic/constants.js` are engine configuration, not in-app
settings. The defaults retain the established rules:

| Flag | Default | Alternative behavior |
| --- | --- | --- |
| `goingOutAppliesPenalty` | `true` | `false` ends the round without applying a final-card attack. With `true`, final twos and Aces settle their draw penalty before scoring, and a final eight records the skipped player. |
| `jackPlayableOnPenalty` | `false` | `true` permits a Jack during a pending draw penalty or skip and clears that effect; a suit choice is still required. |
| `eightCancelPassesSkipOn` | `true` | `false` makes an eight used to counter a skip cancel it without passing a new skip onward. An ordinary eight still starts a skip. |
| `drawRequiresNoPlayable` | `false` | `true` rejects drawing with `HAS_PLAYABLE` when the player has a legal card. |
| `allCrossedTieBreak` | `'roundEnder'` | `'firstSeat'` selects the first seat among tied lowest scores when every active player has crossed 502. Without such a tie, round-ender protection remains. |

`goingOutAppliesPenalty` deliberately defaults to `true`: the existing game
already applied final-card draw penalties. Default round-ender protection also
remains in force when the ender has a higher score than another player.
Tests cover both values of each flag and interacting effects. Browser and full
bot-game acceptance cover the default configuration; alternate rule combinations
need separate UI/bot acceptance testing before use.

## Screens and controls

| Route | Source | Purpose |
| --- | --- | --- |
| `/` | `src/app/index.js` | Home, Play vs Bots, Continue game, History |
| `/setup` | `src/app/setup.js` | Human name, 1–5 bots and seat preview |
| `/game` | `src/app/game.js` | Table, opponents, hand, play/draw actions and pause |
| `/results` | `src/app/results.js` | Round points, leftover cards, totals, eliminations and Next Round |
| `/game-over` | `src/app/game-over.js` | Champion, final standings, save status, History, Play again, Players and Home |
| `/history` | `src/app/history.js` | Latest 50 saved games, scores, dates and loading/empty/error/Retry states |
| `/debug` | `src/app/debug.js` | Development-only testing screen; long-press Home's 502 title |

Tap a glowing card to select it, then press **Play**, or swipe it upward. Jacks
open the suit picker. Draw, Take N, and Accept skip reflect the current state.
Large hands scroll horizontally. Android Back on the table opens pause.

Setup requires a trimmed human name of 1–14 characters. Pause stops bots; Home
preserves the in-memory game for Continue. Reloading or closing the app loses
that game. Firestore history is completed results, not resumable game state.

There is no fixed round cap. The game ends when only one non-eliminated player
remains, using the existing 502-point threshold and round-winner protection.
After the human is eliminated, bot-only rounds advance automatically after a
three-second results pause while the table stays open. Pause or leaving the
table suspends this progression; Continue resumes it. Final standings open
automatically when the bots finish. View game history opens the existing History
screen after the save attempt settles; a failed save is explicitly reported.
No early elimination or artificial winner is introduced.

Direct `/debug` access redirects Home in production. The development debug UI
has suit and rank buttons; the real game uses the Jack demand picker sheet.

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

Configuration is read by [src/services/firebaseConfig.js](src/services/firebaseConfig.js)
from Expo environment variables. All six values are required. No actual values
belong in tracked source files; [.env.example](.env.example) contains placeholders.
Live Firestore saving and retrieval remain unverified until the checklist below
passes against your project.

1. In [Firebase Console](https://console.firebase.google.com/), select your project
   (`card-game-a1f1a` for the Web configuration supplied for this setup). Open
   **Project settings → General → Your apps**, select or register a **Web** app,
   then open **SDK setup and configuration → Config**.
2. In the project root, run `Copy-Item .env.example .env` (PowerShell), or
   `cp .env.example .env` (macOS/Linux). Replace every placeholder using this mapping:

   ```dotenv
   EXPO_PUBLIC_FIREBASE_API_KEY=your-firebase-web-api-key
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-storage-bucket-from-firebase-console
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
   EXPO_PUBLIC_FIREBASE_APP_ID=your-firebase-web-app-id
   ```

   These correspond to `apiKey`, `authDomain`, `projectId`, `storageBucket`,
   `messagingSenderId`, and `appId`, respectively. Copy the bucket value exactly;
   do not infer its suffix. `measurementId` is optional and unused: this app does
   not initialize Analytics. `.env` and environment variants are ignored by Git;
   only the example is tracked. `git check-ignore .env` should print `.env`.
   Do not copy the HTML entities or trailing backslashes from a pasted snippet.
3. Open **Build → Firestore Database** and create a **Cloud Firestore `(default)`**
   database if none exists. Choose the intended location before creating it;
   preserve any existing database. This client uses `getFirestore(app)`, not
   Realtime Database or a named database. The `games` collection is created on
   the first successful completed-game save; do not seed fake records.
4. Review **Firestore Database → Rules** with the project owner. This existing
   client needs permission to list/read `games` and create its completed-game
   documents. Production defaults may deny access. No rules are deployed here;
   do not open the whole database or rely on unrestricted test mode for production.
5. **Authentication:** the current implementation imports no Firebase Auth SDK
   and never signs in. No authentication provider, including Anonymous, is
   required by the client itself. If deployed rules require `request.auth != null`,
   this client will get permission errors. Enabling Anonymous in Console alone
   does not sign it in. If that policy is required, enable **Build → Authentication
   → Sign-in method → Anonymous** and separately implement an approved anonymous
   sign-in flow before saving/fetching. No auth flow or schema change is included
   in this configuration fix.
6. Start with `npx expo start --clear` (or `npm run web` for web), then fully reload
   the app after changing `.env`. For an exported bundle, re-run
   `npx expo export --platform web`; environment values are substituted at bundle
   time. Configure the same six variables in the build environment for remote
   builds rather than committing `.env`.
7. Open Home → History. Missing or whitespace-only values produce **History is
   unavailable** with the exact missing variable names and setup guidance, plus
   Retry. Gameplay still works. After supplying values and reloading, follow the
   live checklist below; a successful initialization is not evidence of a save
   or retrieval. A permission/network error is not an empty history.

[Expo environment variable documentation](https://docs.expo.dev/guides/environment-variables/)
requires direct `process.env.EXPO_PUBLIC_*` references, as used here. These Web SDK
settings are visible in compiled apps; Git ignoring does not make them secrets.
Never put service-account keys or other private credentials in these variables.
[Firebase Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
control database access. History remains a shared collection without a per-user
filter; public read/create permission permits unauthenticated submissions and
cannot establish that scores are honest.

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
  Final standings display the existing save status and a direct History button;
  the button waits until the save attempt settles before fetching records.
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
   draws, stacking twos and Aces, eight counters/acceptance, Jack suit/value
   selection, and 7 of Hearts completion during ordinary turns and pending effects.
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

The current suite has **108 passing tests**: 50 engine, 10 bot, 27 state/reducer,
11 history-record, 4 Firebase-configuration, 3 native-overlay, and 3 spectator
scheduler tests. It includes **500 seeded full bot games** across
2–6 players, with a 20,000-move limit per game. Checks include legal actions,
card conservation, independent scoring, penalties, starters and one survivor.
Failures include the seed.

Focused reducer/dispatch/scheduler integration checks:

```sh
node --test --test-name-pattern="^integration:" tests/state.test.js
```

Where Node worker processes are blocked, run the same suite without process
isolation:

```sh
node --test --test-isolation=none tests/engine.test.js tests/bot.test.js tests/state.test.js tests/history.test.js tests/firebase-config.test.js tests/native-overlay.test.js tests/spectator.test.js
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

### Rule alignment verification — 1 December 2026

- `npm run test:logic`: 108 passed, including suit/value demand validation and
  reset/persistence, stacked Ace penalties, 7H overriding pending effects,
  both settings of every rule flag
  and 500 seeded bot-game simulations. Typecheck passed; lint reported no errors
  and 43 existing warnings.
- The optional focused browser run encountered an app-load timeout and existing
  virtual-clock timing failures. Its Ace assertion was corrected to match the
  displayed `Take 20 cards` text. A live-clock picker rerun was blocked by the
  test server's 180-second readiness timeout. The full updated browser suite
  and physical-phone behavior are not verified.

### Earlier integration verification — 1 December 2026

- Focused browser checks verified a real seeded four-round game through Results,
  Game Over and replay, plus completion controls at two phone sizes. Six
  spectator/champion checks verified automatic bot-only rounds, pause/resume,
  final standings, save-failure reporting, and navigation to History.
- The native overlay regression reproduces the missing positioning caused by
  `StyleSheet.absoluteFillObject` in React Native 0.88 and passes with the
  supported `StyleSheet.absoluteFill`. React Native Web retaining the old
  property explains why browser tests alone did not catch the Android issue.
- Firebase configuration uses the six `EXPO_PUBLIC_FIREBASE_*` values from a
  Git-ignored `.env`; the repository contains `.env.example` placeholders only.
  Live Firestore save/retrieval and final physical-phone acceptance remain
  unverified. A failed save is reported rather than presented as persisted data.

The complete browser/export audit below predates these fixes and rule flags;
it is a historical result, not a claim that the entire updated browser suite
has been rerun.

### Earlier submission verification — 1 December 2026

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
