# Final audit: 502 Card Game

Audit date: **1 December 2026, Asia/Karachi**. Audited commit: **`89dbf0c813e819aedfc270809e13142d43600ea9`**, branch `main`, repository `nawalhasn2738/card-502`.

## Examiner verdict

**NOT READY to certify compliance with the supplied “identical original rules” requirement.** The implementation bundles successfully and its own regression suite passes, but several passing tests enforce rules that differ from the source-of-truth rules supplied for this audit. Passing those tests does not establish grading-rule correctness.

**The Firebase bonus is NOT demonstrated complete.** The implementation exists, configuration is available locally, and error handling is present. No live Firestore save, subsequent server retrieval, published security rules, or Firebase Console document was verified in this audit. Do not claim those ten bonus marks are secured.

The audit does **not** establish that the application fails to launch. Android bundling passed; a physical Android/iOS launch and error-free demonstration remain **UNKNOWN**.

### Highest-priority findings

| ID | Severity | Finding and grading consequence |
| --- | --- | --- |
| R1 | BLOCKER: rule identity | Jacks demand a suit only; value/rank demands are rejected. |
| R2 | BLOCKER: rule identity | Default penalty precedence rejects Jacks and 7 of Hearts during pending draws/skips, contrary to the supplied “always playable” wording. |
| R3 | BLOCKER: rule identity | Counter-Aces keep the penalty at five; the supplied rules require 10, 15, etc. |
| R4 | HIGH | A cancelling eight normally passes a new skip onward, rather than merely cancelling the original skip. This fails a literal cancel-only interpretation of the supplied rule. |
| R5 | BLOCKER: rule identity | The round ender is protected even above 502 and even when another player has the lower score. The supplied unconditional elimination/all-cross survival rules are different. |
| R6 | BLOCKER: rule identity | Next-round starter selection uses previous-round hand points, not cumulative-score sorting; seats are not sorted by score. |
| B1 | BONUS NOT VERIFIED | Real cloud persistence, deployed permissions, and Console evidence are unavailable. History also has no pull-to-refresh or visible Back/Home control. |
| S1 | MEDIUM | A sparse player configuration can throw a `TypeError`; the ordinary setup UI builds dense arrays, so normal UI reachability is not established. |
| S2 | MEDIUM, nondefault setting | Enabling `drawRequiresNoPlayable` can conflict with the bot's deliberate refusal to play a costly 7 of Hearts, producing repeated `INVALID/HAS_PLAYABLE` actions. |
| D1 | MANUAL / UNKNOWN | Instructor animation-library eligibility, independent UI provenance, Fiza's contribution, physical-device acceptance, and the submitted gameplay recording cannot be certified from the available evidence. |

### Read-only compliance and evidence limits

No application source, tests, configuration, README, Git history, or pre-existing screenshot files were edited. No commit, push, package installation, `npm audit fix`, or live Firebase write was performed. The only intentionally created repository file is this report. `git fetch origin` updated Git metadata as expressly requested.

**Read-only exception:** the required lint command, `npm run lint -- --no-cache`, deleted the pre-existing ignored file **`.expo/cache/eslint/.cache_1stqre4`**. A before/after SHA-256 inventory detected its disappearance; `Test-Path` confirmed it was absent. Disabling ESLint caching did not preserve that cache file. Therefore the literal “do not modify, move or delete any existing file” condition was **not fully met**. The file was not recreated or restored, which would require another disallowed repository write. This was a generated-cache side effect, not an application-source change.

The inventory covered **861 existing files**, excluding `.git` and `node_modules`. Apart from the cache deletion, those original files matched their baseline hashes. Dependency files were not individually hashed; no dependency installer was invoked.

Temporary probes, command logs, a source snapshot and export outputs were placed outside the repository at:

`C:\Users\khapl\AppData\Local\Temp\card502-final-audit-e6fe7d1087104e2884df1061e4ba490d`

The snapshot copied tracked source and reused the already installed `node_modules` through a temporary junction. It intentionally omitted `.env`; it is **not** evidence of a clean dependency installation. Existing browser artifacts and README claims were not counted as newly executed browser/device tests. This audit used code review, fresh Node tests/probes and an Android export, not a fresh interactive browser or phone session.

Status meanings: **PASS** = supporting evidence within the stated scope; **FAIL** = observed contradiction or missing requested feature; **UNKNOWN** = missing access, evidence, authoritative clarification, or runtime verification. Recommendations below are not changes made by this audit.

## A. Repository and Git state

### 1. Branches, integration and uncommitted work

Executed `git status`, `git branch -a`, `git remote -v`, `git log --oneline --graph --decorate -25`, `git fetch origin`, ancestry checks, and per-local-branch `git log origin/main..<branch>`.

- Remote: `https://github.com/nawalhasn2738/card-502.git`.
- Local `main` versus fetched `origin/main`: **0 ahead / 0 behind**.
- Local branches: `main`, `nawal/history`. Neither has commits absent from `origin/main`; both are ancestors of `main`.
- Remote feature branches `naval/engine`, `naval/state`, `nawal/bots`, and `nawal/history` are all ancestors of `main`. `git branch -r --no-merged main` and `git ls-files -u` returned no entries.
- Main includes engine, bots, guarded reducer/Context, real mobile UI, Firebase/History, rule flags, spectator completion and documentation. Relevant commits include `9398b67` (mobile UI), `2b4639b` (Firebase environment configuration), `1cf8a35` (native overlay), `2aab7e8` (spectator flow), `d72273a` (rule flags), and merge `89dbf0c` (state branch/integration documentation).
- **Fiza attribution: UNKNOWN.** The mobile-UI commit `9398b67` has Git author label `Claude`. Main clearly contains a real UI, but this does not verify the team's individual contribution statements. This metadata is not proof that the design was copied or that a course policy was breached.

Pre-existing untracked work was preserved:

1. `capture-report.cjs`.
2. `docs/report-screenshots/`: 13 PNGs and `capture-log.json`.

PNG filenames: `01-home-screen.png`, `02-home-history-navigation.png`, `03-player-setup.png`, `04-player-names.png`, `05-initial-gameplay.png`, `06-human-player-turn.png`, `07-special-card-interaction.png`, `07b-special-card-result.png`, `08-bot-turn.png`, `09-round-results.png`, `13-history-empty-or-error.png`, `14-mobile-layout.png`, `15-tablet-or-desktop-layout.png`.

No tracked source modifications existed at audit start. This report is a new untracked file at delivery. The ignored local `.env`, dependencies and build/cache folders are not part of a GitHub clone.

### 2. Ignore rules, junk, credentials and large files

**PASS within scan scope.** [`.gitignore`](../.gitignore) covers `node_modules/`, `.expo/`, `dist/`, `.env`, `.env.*`, and `.env*.local`; it explicitly allows `.env.example`. `git check-ignore` confirmed the requested paths are ignored.

- Both current-tree and relevant historical filename searches found only the placeholder `.env.example`, not a committed `.env`/private-key/service-account filename.
- The current tracked-tree inventory contains **105 files** and no tracked dependency/build-cache directories, files larger than 5 MiB, or obvious private-key/service-account/AWS/GitHub-token signatures in scanned text files.
- Reachable Git object sizes were also checked: **no blobs over 5 MiB**.
- No private credentials were reproduced in this report. Firebase Web identifiers are public client settings, not service-account secrets. No private credential blocker was found by these checks.
- This is a filename/signature scan, not proof that all historical blobs or every possible secret format are clean.

The inert tracked `card-502/package.json` is a fresh-clone usability risk: it declares `main: index.js` but has no corresponding application tree. Run from the **repository root**, not that nested directory.

### 3. Manifest, lockfile and README

**PASS:** root `package.json`, `package-lock.json`, `.env.example` and README are committed. Both JSON files parse; root dependencies/devDependencies match the lockfile's root declarations. `main` is `expo-router/entry` ([package.json:4](../package.json#L4)); scripts are valid string commands. `npm ls --all --json` exited 0 with no reported dependency problems.

README includes root installation/start instructions (`npm ci --legacy-peer-deps=false`, `npm start`), rule decisions/flags, environment-based Firebase setup, default Firestore database/rules/auth notes, and manual verification steps. `npm start` is the `expo start` script; missing literal `npm install` wording is not a functional defect.

What README does not establish: compliance with the **different grading rules supplied here**, live Firebase evidence, instructor-approved animation-package eligibility, verified UI authorship, completed physical-device acceptance, or a gameplay-recording submission. The README's historical full-browser results are not a fresh run of the current complete suite. `docs/CONTRACT.md` still lists the older constants shape and does not fully describe the added flags/`HAS_PLAYABLE` behavior; consult source for current details.

## B. Runs without unexpected errors

### 4. Fresh logic test run

Executed **`npm run test:logic`** at the repository root, using Node **24.14.0** and npm **11.9.0**.

| Result | Count |
| --- | ---: |
| Tests | 104 |
| Passed | 104 |
| Failed / skipped / cancelled | 0 / 0 / 0 |

Duration: approximately **64.3 seconds**. There are no failing test names. The count includes one test that simulates **500 complete seeded bot games**, not 500 extra test cases. These tests verify the implementation's current contract; several deliberately verify behavior that fails the supplied grading rules.

Additional checks: `npm run typecheck` exited 0; `npm run lint -- --no-cache` exited 0 with **0 errors and 43 warnings**. The lint warnings include ref access during render and state updates in effects. Typecheck uses `allowJs: true`, `checkJs: false`; it is not comprehensive static checking of JavaScript correctness. The lint-cache deletion is disclosed above.

### 5. Android bundle, imports and obsolete identifiers

**PASS: Android JavaScript/Hermes export.** From the temporary tracked-source snapshot, executed:

```text
npx --no-install expo export --platform android --output-dir <OS-temp>/android-export --max-workers 2
```

Environment: `CI=1`, `EXPO_OFFLINE=1`, `EXPO_NO_DOTENV=1`, `EXPO_PUBLIC_E2E=0`, `EXPO_NO_TELEMETRY=1`, and an OS-temp Metro-cache directory. No packages were installed. Output: **1,840 bundled modules**, 33 assets, and one **5,661,616-byte Hermes bundle** plus metadata. Bundling took approximately 77.2 seconds and exited 0. No application error was reported; `NO_COLOR`/`FORCE_COLOR` warnings were emitted.

This is **not** an APK/IPA build, app installation, cold start, or physical-phone acceptance test. Those remain **UNKNOWN**. Expo Doctor was not required as a fallback because export was available and passed; no package-fetching Doctor command was run.

Static inspection parsed **54 source modules**. No unresolved relative source/asset imports, wrong-case local path segments, or relative default/named export mismatches were found. Export also resolved the native dependency graph. This does not prove every platform-dependent API call behaves correctly at runtime.

Requested identifier search:

| Identifier | Finding |
| --- | --- |
| `drawnCardId` | Negative assertions in tests only; absent from application state APIs. |
| `ACE_OF_SPADES_POINTS` | No application references found. |
| `sevenOfHeartsNeedsMatch` | No application references found. |
| `JACK_NEEDS_SUIT` | **Current implemented error**, not an unresolved import: engine/reducer return it and UI maps it to feedback. It also evidences the missing value-demand rule. |
| `MUST_DRAW_FIRST` | No application references found. |
| `StyleSheet.absoluteFillObject` | No remaining application uses; appears in explanatory docs/tests. Native-overlay tests verify the replacement `absoluteFill`. |

An initial inventory subprocess failed with sandbox `EPERM`; the approved read-only retry succeeded. A helper initially misread PowerShell's UTF-16 dependency-tree output as UTF-8; decoding it correctly confirmed an empty dependency-problem list. Neither failure was silently treated as a successful application check.

### 6. Real entry screen and wiring

There is **no root `App.js`**, which is correct for the committed Expo Router entry. Reintroducing it is unnecessary. [src/app/_layout.js:39](../src/app/_layout.js#L39) provides gesture/safe-area wrappers, one `GameProvider`, one root history-save hook/status provider, and the Stack. Home, setup, game, results, game-over and History are file-system routes. History is discovered from its route file even though it is not individually listed as a `Stack.Screen`.

[src/app/game.js:53](../src/app/game.js#L53) enables bots only while the game is focused and not paused. Real gameplay is not the debug screen.

**Debug shipping flag:** [src/app/debug.js:1](../src/app/debug.js#L1) redirects Home in production and Home's long-press debug entry is `__DEV__`-gated. However, the debug module is statically imported, and the exported production Hermes file contains `Choose a suit or a rank for the Jack:`, `Or demand a rank:`, and `Last 8 events (newest first):`. Thus debug strings are demonstrably bundled; do not claim debug code was completely excluded. No proof that the release route exposes those controls was found. The debug rank controls also dispatch demands the current reducer intentionally rejects.

### 7. Fresh-clone simulation and exact setup

A new dependency installation was **not executed**, because installing packages was prohibited. A tracked-source snapshot with existing dependencies bundled; full clean-install reproducibility is therefore **UNKNOWN**, not a newly verified `npm ci` result.

Expected recipient steps:

```sh
git clone https://github.com/nawalhasn2738/card-502.git
cd card-502
npm ci --legacy-peer-deps=false
# Optional Firebase: copy .env.example to .env and replace all six placeholders.
npx expo start --clear
```

Use a compatible Node release (this audit used 24.14.0). Open the QR in a compatible Expo Go installation on the same LAN; a tunnel/network alternative or device build may be needed if local connectivity is blocked. Do not run from the nested legacy `card-502/` subdirectory. Gameplay can run with Firebase unconfigured; History then reports the configuration error. Actual Firestore requires the Web settings, `(default)` database and matching deployed read/create permissions. `.env` is intentionally absent from Git; a fresh clone does not inherit this machine's values or screenshots.

No missing root dependency declaration or broken local import was found. The existing lockfile dependency tree is valid. Native runtime/package compatibility on another person's Expo Go/phone remains a manual check; do not upgrade packages during an audit to make that claim.

### 8. Every declared package and its purpose

Declarations: [package.json:5](../package.json#L5). “Indirect” means no direct app import was found, but a concrete runtime/tooling role exists; that is not the same as unused.

| Package | Declared version | Observed purpose / assessment |
| --- | --- | --- |
| `@expo-google-fonts/outfit` | `^0.4.3` | Outfit weights imported by root layout for body/control typography. |
| `@expo-google-fonts/playfair-display` | `^0.4.2` | Playfair weights imported by root layout for display headings. |
| `@expo/metro-runtime` | `~58.0.17` | Indirect Expo Router/Metro runtime dependency; present in Router's manifest. |
| `expo` | `~58.0.26` | Expo CLI/runtime/configuration used by all start/export scripts. |
| `expo-constants` | `~58.0.16` | No direct source import; Router peer/runtime integration. |
| `expo-font` | `~58.0.12` | `useFonts` in root layout. |
| `expo-haptics` | `~58.0.8` | Guarded selection/impact/notification feedback in `src/ui/haptics.js`. |
| `expo-linear-gradient` | `~58.0.4` | Backdrop, buttons, cards, avatars and score-bar gradients. |
| `expo-linking` | `~58.0.17` | No direct source import; Router peer/linking integration. |
| `expo-router` | `~58.0.32` | Entry, Stack, routes, navigation and focus/removal hooks. |
| `expo-splash-screen` | `~58.0.14` | Splash held until fonts are ready; configuration plugin. |
| `expo-status-bar` | `~58.0.5` | Root light-content status bar. |
| `firebase` | `^13.4.0` | Modular Firebase app and Cloud Firestore service. |
| `react` | `19.3.0` | Components, hooks and Context. |
| `react-dom` | `19.3.0` | Indirect renderer for supported web execution/tests, not native UI. |
| `react-native` | `0.88.1` | Actual native components, styles and platform APIs. |
| `react-native-gesture-handler` | `~3.3.0` | Root gesture container and competing hand tap/swipe/scroll gestures. |
| `react-native-reanimated` | `4.7.1` | **Real animation package**: shared values, springs, timing, entry/exit animations and animated components. |
| `react-native-safe-area-context` | `~5.11.1` | Root provider, safe-area screens and insets. |
| `react-native-screens` | `~4.30.1` | Indirect native screen/Router peer dependency. |
| `react-native-svg` | `15.16.0` | Suits, icons, table artwork and other vector decoration. |
| `react-native-web` | `~0.21.4` | Indirect web implementation used by Expo web and Playwright. |
| `react-native-worklets` | `0.13.0` | Reanimated worklet support; `scheduleOnRN` in card flights. |
| `@playwright/test` | `^1.65.1` | Browser-test runner/configuration/helpers, not application UI. |
| `@react-native/metro-config` | `0.88.1` | Explicit tooling dependency satisfying Worklets' declared Metro-config peer. |
| `eslint` | `^9.39.5` | Lint tooling. |
| `eslint-config-expo` | `~58.0.4` | Root Expo ESLint configuration. |
| `typescript` | `~6.0.3` | `tsc --noEmit` tooling; source remains JavaScript. `checkJs: false` limits its assurance. |

No clearly unexplained package was established. Several packages are declared for web support or indirect Expo peers rather than direct imports. The native-style regression uses existing transitive Babel/Hermes tooling; these are not newly installed packages.

**Animation presence/use: PASS.** Examples: [src/components/Buttons.js:7](../src/components/Buttons.js#L7) animates press scale; [src/components/game/Hand.js:29](../src/components/game/Hand.js#L29) animates dealing; [src/components/game/FlightLayer.js:16](../src/components/game/FlightLayer.js#L16) animates flights; [src/app/index.js:60](../src/app/index.js#L60) animates the Home hero. Instructor linked-site eligibility is **UNKNOWN** because that site/list was not supplied. There is no “animation package absent” blocker.

## C. Logic against the supplied original rules

### 9. Rule-by-rule assessment

The supplied audit brief takes priority over historical README/reference interpretations. “Existing test” below means the named test ran in the 104-test suite, even where its asserted behavior is the opposite of the grading rule. Additional probes were written only in the OS-temp `probes.cjs`; their results are in `probe-results.json` there.

| Supplied rule | Status | Current behavior, source and test evidence |
| --- | --- | --- |
| 2–6 players; seven cards each; standard deck | PASS | `constants.js:6`, `engine.js:67`, deck creation. `engine.test.js:30` (“deck has 52 unique cards”) and `:36` (“30 seeds deal seven cards…”). |
| Match top suit or value | PASS | `rules.js:33` handles a demanded suit, otherwise `:34` accepts suit/rank. `engine.test.js:71` (“suit or rank matching…”). |
| Draw one; drawing ends turn, even if drawn card is playable | PASS | `engine.js:254` onward advances the turn. `engine.test.js:237` (“drawing always ends the turn…”). Default `drawRequiresNoPlayable` is false. |
| Jack is wild in a normal turn | PASS | `rules.js:32`. `engine.test.js:153` verifies normal Jack play. |
| Jack demands suit **or value** | FAIL, R1 | `engine.js:176` and `gameReducer.js:20` reject rank demands with `JACK_NEEDS_SUIT`; `SuitPicker.js` offers suits only. `engine.test.js:153` deliberately asserts rejection. Temp probe returned `INVALID/JACK_NEEDS_SUIT` for a rank demand. |
| Jack **always** playable, including pending effects | FAIL, R2 | Default `jackPlayableOnPenalty: false`; `rules.js:25`–`:30` reject it during draws/skips. `engine.test.js:380` and flag tests at `:587`. Probe returned false for two, Ace and skip effects. Changing the flag alone does not add value demands. |
| 7 of Hearts wild; immediately ends normal round | PASS | `rules.js:31`, `engine.js:194`; `engine.test.js:168`. |
| Every player, including the 7H ender, scores leftovers | PASS | `engine.js:118` adds hand points for active players, including the ender. `engine.test.js:168` and `:306`. Probe: ender holding AS added 100. Earlier-eliminated players are not charged again. |
| 7 of Hearts **always** playable during pending effects | FAIL, R2 | Penalty/skip checks precede the 7H exception in `rules.js:25`. `engine.test.js:380` explicitly forbids bypassing. No provided flag enables this variant. |
| Twos stack 2, 4, 6… until accepted | PASS | `engine.js:196`–`:198` accumulates two; `drawCard` settles the pending amount. `engine.test.js:83`. |
| Ace of Spades starts five; counter-Aces stack 10, 15… | FAIL, R3 | `engine.js:200`–`:202` assigns five instead of adding five. `engine.test.js:102` and `:391` explicitly require fixed five. Probe after AS then AH returned 5, not 10. |
| Eight skips next player; own eight cancels that skip | FAIL under cancel-only reading, R4 | A counter-eight normally starts another skip because `eightCancelPassesSkipOn` defaults true (`engine.js:223`). `engine.test.js:135` verifies passing it onward. Probe: seat 1 countered, seat 2 was skipped, turn returned to seat 0. Flag false implements cancel-only behavior. If the examiner intends a fresh skip from the counter-eight, this interpretation needs clarification. |
| Empty-hand finisher scores zero | PASS | Removed final card leaves an empty hand before `endRound`; `engine.test.js:179`, `:337`, `:355`. |
| Exact card point values | PASS | `scoring.js:3` handles AS/7H as 100; `constants.js:23` defines other values. `engine.test.js:58` independently checks every rank/suit. |
| Scores never decrease in valid play | PASS | Games start at zero; `engine.js:121` adds nonnegative card points. Tests at `:58`, `:168`, and the 500-game simulation check scoring. Restart intentionally starts a **new game**, not a score reduction within one game. |
| Every player at >=502 is eliminated | FAIL as an unconditional rule, R5 | The numeric threshold is correctly >=502, but `engine.js:133` excludes the protected ender. `engine.test.js:192` checks the threshold; `:306` explicitly keeps a 7H winner above it. |
| Last remaining player wins | PASS under implemented elimination policy | `engine.js:140`–`:144` assigns the sole survivor. `engine.test.js:192`, `:327`, and `bot.test.js:80`. The survivor can nevertheless be the wrong one under the supplied rules because of R5. |
| When several cross, the lower score survives | FAIL, R5 | Default protection overrides the minimum. `engine.test.js:203` enforces protection. Probe: scores `[590,505]` retained the 590-point ender and eliminated the 505-point player. `allCrossedTieBreak: 'firstSeat'` only changes actual lowest-score ties; it does not repair the unique-lowest case. |
| New-round players sorted by score, lowest first | FAIL, R6 | `engine.js:84`–`:90` keeps seating order and picks the smallest **previous-round points**, not cumulative score. `engine.test.js:216`, `:402` verify that choice. Probe retained scores `[400,10,100]` in seat order and started seat 0. |
| Unqualified statement “a round winner adds 0” | UNKNOWN: brief conflicts internally | This is true for an empty-hand win but conflicts with the explicit 7H-leftover rule in the same brief. Code follows the explicit 7H exception. Obtain examiner clarification rather than silently treating 7H leftovers as a defect. |

### 10. Required edge cases

| Case | Current behavior / risk | Coverage |
| --- | --- | --- |
| a. Last 2 / AS / 8 | Default `goingOutAppliesPenalty: true`: final two includes stacked amount; final AS/counter-Ace draws five before scoring, with no counter response. Final eight records `skippedId`, then round effects clear. A false flag suppresses final effects. Final-eight skipping has no later turn to consume once the round ends. | `engine.test.js:337`, `:355`, `:369`, `:644`, `:705`. |
| b. Jack on pending draw/skip | Illegal by default; true flag permits it, clears pending effects and still requires a suit. Default is a grading mismatch under “always.” | `engine.test.js:380`, `:587`; temp probe. |
| c. Eight cancels/pass-on | Default passes a new skip; false flag only cancels. Counter/ordinary-eight distinction is explicit. | `engine.test.js:135`, `:607`, `:705`. |
| d. Drawing with playable card | Allowed by default, matching the brief. True flag returns `HAS_PLAYABLE`; with a playable skip counter it precedes `SKIP_PENDING`. | `engine.test.js:620`; temp probe returned `DRAW`. |
| e. Jack-demand persistence after draw | Suit demand remains when the next player draws, because drawing does not clear `chosenSuit`. Value-demand persistence cannot be supported because value demands do not exist. | `engine.test.js:237`; temp probe retained `diamonds`. |
| f. Insufficient cards / no moves | `takeFromPile` terminates and draws only available cards; top discard is retained. A shortage still clears the pending amount. `DRAW_EMPTY` passes the turn; no stalemate/cycle termination rule exists. A deliberately non-conserved probe repeated six empty turns and stayed `playing`. This demonstrates missing fallback behavior, **not** proof that a conserved fresh game reaches that position. A 20,000-move simulation bound is a test limit, not an app cap. | `engine.test.js:249`, `:369`; `bot.test.js:80`; temp probes returned zero-card `PENALTY_DRAW` for an unavailable 20-card penalty. |
| g. 7H during pending penalty | Rejected, including skip. This conflicts with the supplied “always” wording. | `engine.test.js:380`, `bot.test.js:161`; temp probe. |
| h. All crossing / exact ties | Default always protects the ender, including higher-score enders. All-equal probe `[505,505,505]` chose ender `p2`. Alternative first-seat flag applies only to tied minima. The supplied rules do not explicitly resolve exact ties; tie policy is known, grading approval is UNKNOWN. | `engine.test.js:203`, `:306`, `:682`; temp probes. |
| i. Round-start order / eliminated seats | Starter uses previous-round points; ties use seat order; eliminated seats get no cards and are skipped. Skipping works, but cumulative-score sorting does not. | `engine.test.js:216`, `:402`, `:475`; `state.test.js:514`; temp probe. |
| j. Two and six players | Heads-up eight can return the turn to the same player; pending counters/penalties work under the implementation's rules. Deals/simulations span 2–6. No fresh phone UI test was run for six seats. | `engine.test.js:36`, `:119`; `bot.test.js:80` (500 games). |
| k. One-card human draws penalty | Having one card is not completion. The penalty is added, turn passes and game remains active. Probe changed hand size 1 to 7 after a six-card penalty, phase `playing`. | Existing general penalty tests; no specifically named one-card-human regression found. Fresh temp probe covers it. |
| l. Opening discard / buried specials | No two, Jack, any Ace, eight or 7H may open. Rejected cards move to the bottom of the undealt pile; an all-forbidden undealt pile returns `NO_OPENING_CARD`. Documented in README and contract. The supplied brief does not define this opening exception; instructor approval is UNKNOWN, particularly legacy eight rejection. | `engine.test.js:36`, `:411`, `:455`; `engine.js:73`. |

### 11. Score and elimination invariants

The normal valid-state pipeline never subtracts points; card values are positive and ordinary empty-hand winners add zero. A 7H finisher can add points under the brief's explicit exception. Numeric >=502 testing is implemented correctly, but the protection override prevents certifying unconditional elimination and minimum-score survival. Those are functional mismatches, not missing tests. Existing tests must not be presented as evidence that the supplied rules were matched.

## D. State, bots and stability

### 12. Lifecycle, rapid actions and eliminated humans

| Area | Assessment and evidence |
| --- | --- |
| Bot cancellation | **PASS, code/unit scope.** `scheduleBotTurn.js:3` schedules one 900 ms callback, marks it inactive after firing, and clears it on cleanup. `useBotTurns.js:9` reruns cleanup on state/enabled changes. Game focus/pause controls `enabled`. |
| Stale callbacks after Restart/Next Round | **PASS.** Callback retains `expectedState`; reducer rejects mismatches (`gameReducer.js:10`). `state.test.js:485` and `:514` explicitly fire old callbacks across real transitions. |
| Duplicate rapid input | **PASS within tests.** `actionGuard.js:2` shares a 350 ms cooldown; `guardedDispatch.js:3` attaches snapshots; reducer only starts a new round from `roundOver`. State tests cover queued duplicates. Browser test definitions cover rapid overlay Next Round and Play Again, but were not freshly run in this audit. |
| Human eliminated with bots remaining | **PASS, unit/code scope.** `game.js:393` shows the eliminated state and a New deal/restart option. Bots remain scheduled. `scheduleSpectatorRound.js:6` automatically dispatches one guarded Next Round after three seconds for bot-only rounds. Pause/unfocus cancels it. `spectator.test.js:18`, `:37`, `:46` pass. On final completion, `game.js:87` navigates a spectator to standings after three seconds. |
| Restart during play | **PASS.** `engine.js:283` rebuilds the game from names/bot flags; scores, elimination, hands, round effects and round count reset. State tests cover stale bot callbacks and one fresh timer. |
| Results / Game Over controls | **PASS, code scope.** `results.js:115` dispatches guarded `NEXT_ROUND`; `game-over.js:74` dispatches `RESTART` and navigates after fresh state. NEXT_ROUND is intentionally ignored after overall Game Over; replay uses RESTART instead. |
| Illegal input feedback | **PASS for tested valid state/payload boundaries.** Engine returns an INVALID event; `ui/events.js:8` maps it to readable messages, and game card selection shows a rejection hint/shake. `HAS_PLAYABLE` currently uses the generic fallback instead of a specific explanatory mapping. Sparse player arrays are an exception below. |
| Human action during bot turn | **PASS at real UI boundary.** `game.js:69` computes `myTurn`, `:225` rejects out-of-turn taps, controls disable play/draw. Engine itself acts for `currentPlayer` and is not an authentication/security boundary. |

**S1 reproduced:** `createGame([{ name: 'A' }, , { name: 'C' }], seededRng)` throws `TypeError: Cannot set properties of null (setting 'hand')`. `setup.js:7` uses `.some`, which skips holes; cloning converts the hole to null before `engine.js:68` assigns hands. README already acknowledges this. Normal setup uses a dense array, so this is malformed-input robustness, not a demonstrated normal phone crash. No existing regression specifically rejects sparse player configurations.

**S2 reproduced under a nondefault rule:** with `drawRequiresNoPlayable=true`, a bot holding 7H and AS against 9D has only 7H playable. `bot.js:38` refuses 7H because leftovers cost 100, chooses DRAW, and `engine.js:237` rejects it with `HAS_PLAYABLE`. Retrying the same policy cannot progress that state. Default false does not exhibit this rejection. Engine-only flag tests do not establish integrated alternate-mode bot correctness.

### 13. Risky code review

- **Firebase promises:** both service methods catch rejections; the save hook catches record/service exceptions. Splash and haptic promises have rejection handlers. No application `console.error`/`console.warn` spam was found.
- **Late state updates:** `history.js:68` uses an active flag; `useSaveGameHistory.js:10` uses a mounted flag and per-attempt identity. `ui/useCountUp.js:19`, `TableHud.js:86`, and game nudge/navigation effects clear timers. Conversely `game.js:113` schedules flash cleanup without storing/clearing its timer on unmount, and `setup.js:105` has an uncancelled 300 ms failure fallback. These are cleanup risks, not freshly observed crashes.
- **State mutation:** normal engine actions clone before changing hands/piles/scores. UI display sorting copies arrays; `buildGameRecord` sorts newly constructed player records. The engine mutation regression and 500-game checks passed. Tests temporarily change RULES with `try/finally`; this is test configuration, not gameplay state mutation.
- **List keys:** card/player IDs are used in gameplay. History uses document ID plus list index, and player rows use indices; this is not a missing-key crash but is weaker identity handling for future reordering/live updates.
- **Browser globals:** no `localStorage` use found. `useSheetAccessibility.js:12` returns on native before touching `document`/`HTMLElement`; native uses BackHandler instead. `GameContext.js:8` only enables the harness on development web, and `harness?.attach(window, …)` short-circuits argument evaluation when the harness is null. It is not an unconditional native `window` access. Android export passed, but native runtime remains manual.
- **Remaining uncertainty:** an export and pure logic tests cannot establish absence of all unhandled runtime failures, navigation races, memory leaks or physical-device rendering bugs.

## E. UI/UX, responsiveness and forbidden features

### 14. Restart / replay

**PASS by code:** pause has Restart game and confirmation (`game.js:460` area); eliminated humans have New deal, which opens the same restart confirmation; final standings have Play again, Players and Home (`game-over.js:121`). They preserve the distinction between a new game and a new round. The latest recorded browser tests cover these paths, but no new browser run was performed here.

### 15. Responsive implementation review

**Positive code evidence:** Home/setup/game use `useWindowDimensions`; root/screens use safe-area providers/insets; setup's table is capped at 340 and based on viewport width; Game Over's 240-wide champion area plus padding fits a 320-wide screen; the overlay panel caps width at 360 and height after insets; History caps content at 680. Opponent names use `numberOfLines={1}` and setup caps human names at 14 characters.

[Hand.js:123](../src/components/game/Hand.js#L123) calculates fan spacing and switches to horizontal scrolling when the total exceeds usable width. Thus hands above 15 cards have a scroll mechanism rather than requiring every card to fit. Game's table has a 150-pixel minimum height (`game.js:506`) and compact modes; large text, short screens and a tall footer can still compete for height.

**UNKNOWN for final phone acceptance:** code review is not a measurement at every 320–360 px phone, Android system font scale, tablet, or safe-area configuration. Only historical screenshots/browser artifacts are available. The native absolute-fill issue has a passing regression, but this audit did not personally observe the repaired phone screen. Tiny seat labels, truncated names, and overly stretched wide gameplay remain usability review points rather than proven overflow defects.

### 16. Own design and forbidden features

Theme: [src/ui/theme.js:4](../src/ui/theme.js#L4). Main palette: night `#070A16`, navy `#121834`, green felt `#0E6B54`, gold `#E9C46A`, ivory text `#F5F1E6`; Playfair Display headings and Outfit body text. Cards, suits, table and effects are composed from React Native/SVG, rather than an embedded original-game website. No remote original-game image asset URL was found in application source. The game name and standard card symbols are shared concepts, not proof of copied UI.

**Originality/provenance: UNKNOWN.** No side-by-side original-site visual/provenance review or designer testimony was supplied. Custom-looking implementation and a different runtime do not prove an independent design. Fiza's authorship also remains unverified by Git; students should be able to explain the design and implementation in viva. `docs/UI_REDESIGN_BRIEF.md` is a proposed redesign document, not evidence that that proposed redesign was implemented.

**Forbidden-feature scan: PASS in inspected application source.** No voice chat, text chat, multiplayer rooms, in-app guide/how-to/rules route, or corresponding app networking was found. `src/logic/rules.js` is engine logic, not a rules screen. Debug diagnostic text is not a how-to screen; its bundled presence is separately flagged above. README/contract documentation is outside the app and is not a forbidden in-app guide.

### 17. Accessibility and basic usability

- Primary/secondary controls are approximately 48–58 px high; IconButton defaults to 44 px and steppers use 48 ([Buttons.js:24](../src/components/Buttons.js#L24), `:55`, `:78`). Suit options are large panels; cancel has vertical padding. Card views have accessible button roles, card names, selection state and keyboard activation (`Hand.js:91`). Fanned overlap can reduce the exposed touch area; target bounding dimensions alone do not certify every exposed card region as >=44 px.
- Current turn is shown through YOUR TURN/seat highlighting, bot-thinking status and disabled controls. Pending draw/skip and suit demand have text/icon prompts (`ui/events.js:60`, `game/TableHud.js`). Illegal cards have a reason/hint and shake; support does not rely on color alone.
- **Value-demand indication: FAIL because value demands are not implemented**, not merely a missing label.
- Opaque theme-token contrast calculations: text/night **17.49:1**, muted text/night **6.52:1**, goldInk/gold **8.30:1**, cardRed/cardFace **4.57:1**, cardBlack/cardFace **15.63:1**. These are selected token pairs, not a full composited-screen WCAG audit. Translucent, dimmed, disabled and animated states were not measured comprehensively.
- Some labels are 8.5–12.5 px (`game.js` left-chip styles; `OpponentSeat.js:93`), which is a readability concern. TalkBack/VoiceOver, enlarged fonts, keyboard navigation throughout all routes and color-vision usability remain **UNKNOWN** on devices.

### Submission evidence

React Native source and a synchronized GitHub repository exist. Thirteen local screenshots exist but are **untracked**, so they are absent from a fresh clone. No game-over/replay/populated-History screenshots are present in that folder, and no gameplay `.mp4`, `.mov`, or `.webm` was found in the searched project files. A recording submitted elsewhere is **UNKNOWN**; do not mark the recording deliverable complete from this repository. This audit did not create or alter screenshots or a recording.

## F. Firebase bonus: completion cannot be certified

### 18. Initialization, completed-game save and duplication

**Implementation: Cloud Firestore, not Realtime Database.** `firebase` is declared in [package.json:18](../package.json#L18). The committed config adapter reads six direct Expo-public environment references ([firebaseConfig.js:3](../src/services/firebaseConfig.js#L3)). The local ignored `.env` exists and all six keys are nonempty; no values are reproduced here. Local presence is not proof the credentials identify a usable database or permissions.

[firebase.js:9](../src/services/firebase.js#L9) validates missing/whitespace values, catches initialization errors, keeps `db=null` on failure, and reuses the default Firebase app. `isFirebaseInitialized` only means local SDK initialization. Four configuration tests cover these branches through isolated SDK-boundary spies, **not through a real cloud connection**.

[useSaveGameHistory.js:17](../src/hooks/useSaveGameHistory.js#L17) saves only for `phase === 'gameOver'`. A ref claims the attempt **before** building/saving; re-renders and Strict Mode effect replay see the claim. Leaving Game Over for a committed new game clears it; old async completions cannot overwrite the next game's status. Only one root hook is mounted; final standings consume a status Context rather than mounting a second saver.

**At-most-one application attempt per mounted finished game: supported by code. Exactly-once durable server persistence: UNKNOWN.** There is no stored game ID, durable idempotency guard, failed-save retry, or session recovery. No fresh mounted Strict Mode/successful autosave test or live duplicate-document check was executed. Record-builder unit tests do not prove that React lifecycle/cloud behavior.

Written shape: `winnerName`, `winnerIsBot`, `humanName`, `playerCount`, `rounds`, and `players[]` containing `name`, `isBot`, `score`, `eliminated`, plus `finishedAt: serverTimestamp()` ([gameRecord.js:40](../src/services/gameRecord.js#L40), [historyService.js:41](../src/services/historyService.js#L41)). Every player is included, including earlier eliminations. Active game hands/state are not stored; this is final-score history, not a move-by-move replay. `tests/history.test.js:27`, `:58`, `:69`, and `:85` validate the record and immutability.

Service exceptions become failure results; the hook catches errors; final standings show saving/saved/failed and allow gameplay/replay to continue (`game-over.js:113`). Permission-denied/offline behavior against the actual project is **UNKNOWN**. There is no application-level save timeout; if an offline write remains pending rather than rejecting, status and the disabled History shortcut may remain “Saving” until it settles. Replay/Home are not gated on that save. Do not claim an immediate offline-failure message was demonstrated.

### 19. History feature checklist

| Requested behavior | Assessment | Evidence / limitation |
| --- | --- | --- |
| Home access | PASS, code | `index.js:113` pushes `/history`. Final standings also have a History shortcut. |
| A way back | UNKNOWN on device / UX gap | Root headers are hidden; History provides no own Back/Home button. Platform/browser back may return through the Stack, but was not exercised here. Do not describe the page as having a visible back control. |
| Loading | PASS, code | `history.js:113` ActivityIndicator and loading label. |
| Error and Retry | PASS, code | `history.js:118`–`:120`; Retry increments the fetch attempt. |
| Genuine empty state | PASS, code; live result UNKNOWN | Only a successful fetch with zero games displays No games yet (`:124`). No live empty database was queried. |
| Newest first | PASS, query definition | `historyService.js:59` orders `finishedAt` descending, limited to 50, with `getDocsFromServer()`. Actual results/permissions were not tested live. |
| Pull-to-refresh | FAIL: missing | FlatList at `history.js:96` has no `onRefresh`, `refreshing`, or RefreshControl. Retry exists only for error state. |
| Winner/date/rounds/all scores/elimination | PASS, rendering code | `history.js:25`–`:58`; timestamp converted by service. Actual populated rendering remains unverified in this audit. |
| Missing/malformed fields | PASS, defensive code review | Object/array/name/number/date guards provide fallbacks; malformed players are rendered without assuming their fields. No fresh mounted malformed-record rendering test was run. |
| No stale fetch setState after unmount | PASS, code | Effect's active flag and cleanup at `history.js:68`–`:86`. |

There is no in-app Firebase authentication or per-user filtering. History is a shared collection, not a private account history.

### 20. Security rules, shape compatibility and manual evidence

No `firestore.rules`, Firebase deployment configuration, or concrete deployed rule source was found. README describes manual review of permissions but does not supply inspectable deployed rules. **Document/rules compatibility is UNKNOWN**: it cannot be confirmed from the client shape alone. In particular, rules requiring `request.auth != null` will not be satisfied by this client, which never signs in. Merely enabling Anonymous Authentication in Console does not add a client sign-in flow.

**I cannot see the Firebase Console.** The following remain MANUAL and must not be inferred from config values, a green SDK initializer, local mocks, or passing record tests:

1. Confirm the intended Firebase project and `(default)` Cloud Firestore database exist.
2. Inspect and publish the actual rules; verify read/list and create access for `games` under the intended access policy. Do not solve permission errors by opening the entire database indiscriminately.
3. Finish a real game and see exactly one newly created `games` document in Console with a resolved server timestamp and all final player scores.
4. Retrieve that same document through History and compare winner, rounds, names, scores, flags and date/time against Console.
5. Re-render/navigate without duplicating that finished game's document; finish another game after replay and confirm exactly one additional record.
6. Exercise offline and permission-denied conditions, observe the app's actual status/Retry behavior, then restore connectivity/permissions and verify the documented recovery path. The current save hook has no manual retry for a failed finished-game save.

Until that evidence exists, **bonus completeness remains UNKNOWN / not demonstrated**, even though substantial client implementation is present.

## Rubric assessment and required follow-up

| Rubric category | Audit conclusion |
| --- | --- |
| Game rules and logic — 25 | Material FAILs against supplied rules R1–R6; do not claim identical behavior. |
| UI/UX — 20 | Real themed UI and responsive mechanisms exist; independent design provenance and final device usability remain UNKNOWN. |
| React Native implementation — 15 | Real RN/Expo Router source and successful Android Hermes export; physical runtime and instructor package-list acceptance remain UNKNOWN. |
| Logic/state management — 15 | Strong regression/immutability/timer safeguards; wrong grading semantics and nondefault bot-rule incompatibility remain material. |
| Error handling/stability — 5 | 104 tests pass, clean dependency tree and safe Firebase error paths; 43 lint warnings, sparse-input throw and cleanup/runtime uncertainties prevent an unconditional stability certification. |
| Viva/code understanding — 20 | UNKNOWN. Cannot be awarded from automated checks or author labels. |
| Firebase bonus — 10 | Not demonstrated complete; live persistence and deployed rules require manual evidence. |

No numerical mark is fabricated. The brief's no-marks-if-it-does-not-run condition cannot be evaluated conclusively without a device demonstration; a successful export alone is insufficient either to award runtime marks or to assert zero marks.

Recommended order, **not performed by this read-only audit**:

1. Obtain written instructor confirmation of the rule discrepancies and the internally conflicting “winner always adds zero” statement. If the supplied audit rules prevail, align implementation and independent tests for rank demands, always-playable exceptions, Ace stacking, cancel-only eights, elimination/survival and score-sorted new rounds.
2. Prove a fresh physical-phone launch and complete multi-round game, including elimination, automatic spectator progression and replay, using the exact submitted commit.
3. Complete the live Firebase/Console checklist before advertising the bonus as complete; address visible History navigation/refresh and the failed-save recovery decision.
4. Confirm the animation package is on the instructor's linked list and prepare explanation of actual Reanimated usage. Establish design/team contribution evidence and each student's code understanding without relying on Git author labels alone.
5. Finish submission artifacts: actual final-game/History screenshots and a genuine gameplay recording, supplied through the required submission channel. Preserve credentials and avoid presenting a configuration-error screenshot as working Firebase.

Only this audit report is intended for delivery from this task. No corrective code changes, commits, pushes, package installations, fabricated Firebase results, screenshots or videos were produced.
