# 502 Card Game

A single-device Expo / React Native card game: one human plays against 1–5 bots.
Gameplay is local, with React Context and `useReducer`; optional completed-game
history uses Cloud Firestore. There is no custom backend server, multiplayer,
voice, chat, or in-app help/tutorial.

Runtime: Expo SDK 58, React 19.3.0, React Native 0.88.1, Expo Router, JavaScript,
and Firebase JavaScript SDK 13.4.0.

## Run locally

```sh
npm ci
npm start
```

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
- A legal 7 of Hearts ends the round immediately. Its player's remaining cards
  still score, and the round winner is protected from elimination for that round.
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
Configuration is stored in source, not environment variables; once real Web
configuration is committed, fresh clones need no separate env file.

The intended project is `502-card-game`, using the `(default)` Firestore database
in `asia-south1`; confirm these in Firebase Console. The client uses
`getFirestore(app)` and does not set the database region. Configuration and local
initialization alone do not prove network access or read/write permission.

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
it is not comprehensive static typing. Relevant packages match the installed
Expo SDK 58 bundled-version requirements.

The read-only audit on 1 December 2026 passed 83 tests and typecheck.
Repository-wide `eslint .` reported **1 error and 43 warnings**. The error is a
React-hook lint false positive on Playwright's fixture callback named `use` in
`tests/e2e/fixtures/test.js`. Warnings include 42 pre-bonus warnings and one
autosave effect-state warning. These remain unresolved; repository-wide lint
must not be described as clean. Compiler migration diagnostics are intentionally
warnings in the existing ESLint configuration.

Browser scripts cover setup, gameplay, special cards, scoring, navigation and
responsive interactions:

```sh
npm run test:e2e
npm run test:e2e:phase1
npm run test:e2e:phase2
npm run test:e2e:phase3
npm run test:e2e:phase4
npm run test:e2e:phase5
```

See [tests/e2e/README.md](tests/e2e/README.md). Its earlier 116-test browser result
was not rerun for Firebase changes. Generated reports/screenshots are ignored
and are not included in a fresh clone. Browser tests are not native phone tests.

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
