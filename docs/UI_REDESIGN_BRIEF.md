# 502 UI redesign brief

Status: discovery and proposed design blueprint, awaiting approval. 30 November 2026.

This document proposes presentation changes only. It does not authorize implementation,
new features, dependency installation, game-rule changes or a state-management rewrite.
The screen specifications below develop **Direction A: Signal Table**, the recommended
direction. Directions B and C are genuine alternatives, not additional themes to build.
If another direction is selected, revise its visual tokens before implementation while
retaining the functional and accessibility requirements in this brief.

## 1. Existing application assessment

### 1.1 Inspection and sources

The assessment uses the actual implementation, not just the README:

| Area | Inspected sources |
| --- | --- |
| Runtime/configuration | Root `package.json`, `app.json`, `src/app/_layout.js`, `tsconfig.json`, `playwright.config.js`, `AGENTS.md` |
| Screens | `src/app/index.js`, `setup.js`, `game.js`, `results.js`, `game-over.js`, `debug.js`; internal `src/screens/DebugScreen.js` |
| Shared presentation | All components in `src/components/`, including `PlayingCard`, `SuitIcon`, `Icon`, `Avatar`, `Buttons`, `Sheet`, `SuitPicker`, `Backdrop`, `Confetti`, `ScoreBar` |
| Table presentation | `src/components/game/Hand.js`, `OpponentSeat.js`, `Piles.js`, `TableHud.js`, `RoundEndOverlay.js`, `Anchor.js`, `FlightLayer.js` |
| Presentation helpers | `src/ui/theme.js`, `cards.js`, `events.js`, `players.js`, `haptics.js`, `useCountUp.js` |
| Behavior boundaries | `src/state/`, `src/hooks/`, all modules in `src/logic/`, and `src/testing/gameHarness.js` |
| Verification | The three logic test files; setup, gameplay, special-card, scoring and stability E2E suites; browser fixtures/helpers; production verification helper; `tests/e2e/README.md` |
| Evidence | Existing Phase 5 summary, saved viewport screenshots/contact sheets and geometry records |

Project behavior is governed by [the contract](CONTRACT.md) and the inspected code.
External comparison: [official rules](https://502-game.vercel.app/rules) and
[official FAQ](https://502-game.vercel.app/faq), reviewed for this brief. Existing
interpretations remain authoritative where the references conflict; see section 1.4.
Technical planning uses the [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/).

### 1.2 Architecture and current visual language

- Expo SDK `~58.0.26`, React 19.3, React Native 0.88.1, Expo Router `~58.0.32`.
  The root entry is `expo-router/entry`; public routes live in `src/app/`.
- `_layout.js` owns font/splash readiness, gesture and safe-area providers, a single
  `GameProvider`, light status-bar content and the existing Stack navigation.
- `GameProvider` uses a reducer and guarded snapshot dispatch. The pure CommonJS engine
  owns legal moves, drawing, scoring, rounds and elimination. Local screen state owns
  selection, open sheets, transient feedback and animation presentation.
- Current identity: navy gradients, green oval felt, gold pill buttons, ivory cards,
  Playfair Display headlines and Outfit utility text. Shared tokens exist, but several
  components also use literal colors, spacing and animation settings.
- Cards are native/vector compositions, not image sprites: rank text, SVG suits,
  effect badges, patterned backs and a width-to-height ratio of 1:1.42.
- Reanimated drives selection lift, dealing, card flight, pulses, sheets, scoring and
  celebration. Gesture Handler arbitrates taps, vertical swipes and horizontal hands.
- Games exist in memory only. Home can preserve an active/completed-round game;
  refreshing or terminating the application loses it. This redesign does not add saves.
- The native app is portrait-only; tablet support exists. No generated `ios/` or
  `android/` project is part of this source layout.
- A nested `card-502/package.json` exists without a corresponding application tree.
  The inspected/runnable application is the workspace root. Do not target or clean up
  the nested manifest as part of the redesign.

Strengths to retain: explicit Play confirmation, state-driven round completion,
visible next-round actions, accurate score breakdowns, protected-winner labels,
accessible control names, keyboard card selection, bounded large-hand scrolling,
pause-aware bot scheduling and tested restart/navigation guards.

Design opportunities, not newly reproduced functional bugs:

- The large decorative oval and broad desktop buttons consume space without improving
  information hierarchy. Constrain the board rather than stretching phone UI edge to edge.
- Suit/rank matching appears in several places; use one dominant current-condition area,
  while keeping feedback and actionable instructions available.
- Strong glow, gradient and translucent-panel treatments compete with card selection.
  Give emphasis to the current decision rather than every surface.
- Some compact score labels are very small, and long names can ellipsize beside badges.
  Design names and score labels into the layout before allocating decoration.
- Results and Game Over should share the same player identity and numeric layout as
  gameplay instead of looking like separate visual systems.

The recorded Phase 5 baseline is 116 passing browser tests, 72 passing logic tests,
including 500 seeded bot games, and 42 existing lint warnings with no lint errors.
These are prior verification results, not tests rerun for this discovery task.
The existing results-row opacity animation warning remains; a regression confirms
the sitting-out treatment after animation. Native Android checks remain outstanding.

Visual evidence: [small phone contact sheet](../tests/e2e/artifacts/phase5-gallery/320x568/contact-sheet.png),
[typical phone](../tests/e2e/artifacts/phase5-gallery/375x812/contact-sheet.png),
[large phone](../tests/e2e/artifacts/phase5-gallery/430x932/contact-sheet.png),
[tablet](../tests/e2e/artifacts/phase5-gallery/768x1024/contact-sheet.png),
[desktop](../tests/e2e/artifacts/phase5-gallery/1365x900/contact-sheet.png).
These files are local ignored QA artifacts, not guaranteed to exist in a fresh clone.

### 1.3 Gameplay information and behavior that must survive

The following is a preservation checklist derived from project code and contract.
It is not a new rules specification or an in-app help feature.

| Area | Required behavior/information |
| --- | --- |
| Setup | One human plus 1-5 bots, meaning 2-6 total players. Default is two bots. Human name is required, trimmed on start, maximum 14 characters; counter remains visible. Empty/spaces-only input displays `Please enter your name.` and stays on setup. Preserve default bot names and collision handling, including the Orion fallback. |
| Starting | Seven cards per eligible player from a standard 52-card deck, neutral opening discard under the current engine policy, first human seat starts round one. No duplicate initialization from repeated Deal presses. |
| Table | Show round number, eligible-player count, current seat/turn, bot thinking, opponent names, card counts, cumulative scores, elimination and clockwise seat identity. Opponent cards remain hidden during play. |
| Human hand | Preserve display-only suit/rank sorting and stable card IDs. Tapping selects/reselects; tapping the same card does not deselect or auto-play. Play confirms. Existing upward swipe may play a legal card; horizontal hand scrolling must not play it. Keyboard Enter/Space selects, then Play commits. |
| Ordinary turn | Match suit or rank, subject to pending effects and called suit. Drawing one ends the turn, even if that card is playable; drawing is allowed when another card could be played. There is no generic normal-turn Pass action. |
| Two | Each 2 adds two to the pending total. Only a 2 responds; otherwise take the accumulated draw. Show the total and affected player, not just the most recent +2. |
| Aces | A-spades begins a fixed five-card penalty; any Ace can pass it without increasing it. Other Aces have no standalone attack. Keep the fixed-five wording distinct from accumulating 2s. |
| Eight | Skip the next eligible player. A held 8 can counter; accepting a skip draws no cards. If no counter is available the engine can skip immediately. The UI must not insert a new response turn. |
| Jack | Wild on an ordinary legal turn; choosing a valid suit is required before committing the play. Cancellation keeps the Jack. No rank choice or implicit default suit submission. A called suit persists through a draw until a subsequent play resolves/replaces it. |
| Seven of Hearts | A legal 7H ends the round immediately and its player wins. Leftovers still score. The winner is protected from elimination for that round, including at/above 502. |
| Pending conditions | Pending draw/skip rules take precedence over ordinary suit/rank matching and wild cards. Jack and 7H cannot bypass them. Penalty acceptance ends the turn. |
| Terminal play | Empty hand ends the round. The engine resolves final-card draw obligations before scoring, including its current counter-Ace behavior. Show the resulting committed hand counts and scores; do not animate an intermediate score into a second scoring event. |
| Scoring | Leftover 7H/A-spades: 100; other Aces: 20; 2/8/J: 30; 10/Q/K: 10; 3/4/5/6/9/other 7s: 5. Distinguish this round's increment, cumulative total and current in-hand value. |
| Elimination | Non-winning players at or above 502 are eliminated. Multiple seats may leave together. Skip eliminated players; never show their old cards as playable. One remaining eligible seat is overall champion. |
| Results | Correct round winner/reason, remaining cards, points added, cumulative scores, newly eliminated players, already sitting-out players and protected winners. Preserve current ordering: round winner first, then round points, sitting-out entries last. |
| Next round | Lowest previous-round points among eligible seats starts; ties use seat order. Fresh full deck, seven cards for eligible seats only, retained totals and no old penalties/selection/feedback/timers. NEXT_ROUND only advances `roundOver`; it does not restart `gameOver`. |
| Game Over | Champion comes from state, not a UI sort. Preserve champion-first final standings and the current remaining score order. A protected champion can exceed 502; avoid unconditional under-502 claims. Play again resets all seats/scores/rounds; Players goes to setup; Home goes Home. |
| Pause and navigation | Resume preserves the game. Restart requires the existing confirmation. Return Home keeps in-memory state. Starting over an unfinished game uses replacement confirmation. Bots pause when the game is unfocused or its menu is open. |
| Resilience | Preserve exhausted-pile/reshuffle feedback, retryable deal failures, invalid-action feedback and redirection when no game exists. Never make decorative animation completion a prerequisite for state/navigation. |

### 1.4 Unresolved interpretations: freeze, do not redesign around assumptions

| Ambiguity | Existing behavior to preserve |
| --- | --- |
| Neutral opener wording versus an opening list omitting 8 | Engine continues to reject opening 8s, all Aces, 2s, Jacks and 7H. |
| Fewest previous-round points versus winner-always-starts wording | Lowest previous-round points wins the starter decision; seat-order ties. A 7H winner need not start. |
| Winner protection versus the all-cross-502 lowest-total fallback | Winner protection takes priority; do not substitute a lowest-total champion when everyone crosses. |
| Terminal examples naming 2/A-spades but not a counter Ace | Preserve the existing final-counter penalty resolution before scoring. |
| No legal opening card remains after dealing | Retain the engine's invalid/retry behavior; no new automatic redeal rule. |

Do not write redesign copy that resolves these ambiguities. Multiplayer/account/rejoin
claims from the external website are not requirements for this local bot game.

### 1.5 Three creative directions

| Direction | Visual proposal | Advantages | Disadvantages |
| --- | --- | --- | --- |
| **A. Signal Table — recommended** | Graphite/teal-black board, mint action color, restrained blue focus accents, ivory cards, geometric Outfit typography, fine vector registration marks. Replace literal felt with a compact playing surface. | Strong distinction between decision, effect and decoration; effective dark mobile contrast; cohesive across every screen; uses installed fonts/SVG/animation stack. | Needs careful separation of mint success/selection/action roles; can look like a utility dashboard if the cards and brand illustration lack personality. |
| **B. Paper Club** | Warm paper `#F7F0E2`, dark ink `#1C2930`, vermilion `#B42F32`, muted olive `#566B53`; Playfair display with Outfit utility; printed borders and abstract suit compositions. | Most distinct from the current dark casino; welcoming, editorial and readable in daylight; existing font families fit naturally. | Requires a coordinated light-surface/status-bar pass; card edges must remain distinct from paper; print texture must not reduce clarity or add costly raster assets. |
| **C. Velvet Circuit** | Aubergine `#1D1428`, brass `#E5BC77`, jade `#78C5B1`, lavender `#B8A9D1`; Playfair hero type, Outfit numbers; layered club-like panels with very limited glow. | Strong celebratory game identity; familiar transition from the current premium style; suits champion/results scenes well. | Less radical than A/B; highest risk of recreating glow-heavy hierarchy, transparency contrast problems and decoration pressure on small phones. |

Recommendation: **Signal Table**. Its main idea is a recognizable card game with a
clear decision center, not a full-width dashboard or a neon effects showcase. Give
cards, player identity and the 502 numeral character; keep the control system quiet.
Choose one direction before implementation. No theme picker is proposed.

## 2. Complete screen and state inventory

| ID | Surface/entry | Important variants |
| --- | --- | --- |
| S0 | Font/splash readiness in `_layout.js` | Loading; readiness after loaded fonts or font error; no fabricated progress percentage. |
| S1 | Home `/` | Fresh game, continuing active game, continuing a completed round; no Continue after Game Over. |
| S2 | Setup `/setup` | Blank/focused/error/14-character names; bot counts 1-5; keyboard/reduced height; deal failure. |
| S3 | Game `/game` | Human turn, bot turn, selected/unplayable cards, large hands, draw/skip/suit demands, reshuffle, terminal state. |
| S3a | Eliminated-human spectator region | Bots continue; Leave and New deal remain available. |
| O1 | Pause sheet | Resume, Restart game, Return to Home; can be reached by Pause or navigation prevention. |
| O2 | Restart confirmation | Restart, Cancel; all seats/scores reset only on confirmation. |
| O3 | Replace-current-game confirmation on setup | Start new game, Cancel; cancellation retains the old game and typed setup data. |
| O4 | Jack suit selector | Four suits, remaining counts excluding the Jack, tied BEST suggestions, cancellation. |
| O5 | Round-end/Game-Over table overlay | Winner, final card/reason, per-player totals/counts; pinned Next Round or final-standings route. |
| S4 | Round Results `/results` | Empty-hand/7H finish, protected winner, new eliminations, already eliminated seats, deal retry; alternate champion action when game is over. |
| S5 | Game Over `/game-over` | Human/bot champion, final standings, singular/plural rounds, replay/Players/Home. |
| F1 | Inline/transient feedback | Invalid card/wait prompt, pending condition, played/drawn/skipped/reshuffled feedback, deal errors. Not separate routes. |
| G1 | Navigation/system-owned surfaces | Setup Back, game leave protection, browser refresh/close prompt where supported, no-game redirects, router unmatched route. No invented custom quit dialog. |
| D1 | Internal `/debug` | Development only; production redirects Home. Not part of the redesign or production navigation. |

There are five normal user-facing routes. Round completion and Jack choice are
overlays, not additional routes. There is no production How to Play/help, chat,
voice, multiplayer lobby, account, shop or settings surface to design.

## 3. Screen-by-screen redesign plan

All specifications use section 4's tokens, sizing and type hierarchy. They preserve
the current accessible command names unless a later explicitly reviewed semantic
improvement requires equivalent test updates. Values are design targets to validate
in the renderer, not permission to replace existing callbacks or guards.

### S0. Loading/readiness

- **Layout/hierarchy:** centered text-based 502 mark on `canvas`; a small existing-stack
  activity indication may accompany it. No navigation actions before readiness.
- **Information/interactions:** genuine font/splash readiness only; retain the existing
  loaded-or-error behavior. Do not invent a network loading stage or retry rule.
- **Visuals/type/spacing:** Outfit 800 mark, 48-64 logical units; mint on graphite,
  16-unit separation to a 14-unit label. No card/panel needed.
- **Motion/small screens:** bounded opacity entry; same centered structure at every size,
  safe-area aware. Reduce motion to a static mark. Accessible loading announcement
  should happen once; decoration is not a focus target.

### S1. Home

- **Layout/hierarchy:** a constrained vertical composition: small identity line, large
  502 wordmark, a compact geometric suit/card composition, then the action area.
  On desktop use a centered 560-unit landing column, not a screen-wide pill.
- **Information/actions:** fresh state has Play vs Bots. Resumable state promotes
  Continue game, with correct round-in-progress/complete copy; New game stays secondary.
  Keep the existing footer facts brief. No help or unavailable-feature links.
- **Cards/panels/type:** use three to five familiar face cards in a bounded composition,
  not an unbounded felt table. Display 64-88; supporting text 16/24; footer 12/16.
- **Colors/spacing:** `canvas`, `text`, mint CTA, `muted`; 24-unit desktop/normal-phone
  content padding, 16 on small phones, 24 between identity and actions.
- **Motion:** short controlled fan/settle and CTA entry, with no spring overshoot outside
  the illustration's final bounds. No endless motion required to communicate readiness.
- **Small screen/accessibility:** shorten decoration before compressing copy/actions;
  allow scrolling under large text. Retain real text for the brand, labeled buttons,
  visible keyboard focus and correct Continue state. Keep internal long-press debug
  access development-only rather than presenting it as a feature.

### S2. Player Setup

- **Layout/hierarchy:** Back/title header; name field; opponent stepper; compact seat
  preview; short facts; pinned Deal the cards footer. One form column, maximum 560.
- **Information/actions:** required Your name, live `n/14`, inline validation, minus/plus
  controls and explicit bot/total-player caption. Preserve default two bots and every
  existing boundary, collision policy and replacement confirmation.
- **Panels/cards/type:** name and stepper use the same `surface` panel and 12-unit
  corner radius; preview uses simple avatar/suit marks instead of a large oval.
  Title 28/34; input 17/24; labels/counter 13/18; bot number 32/38.
- **Colors/spacing:** `text`, `muted`, `controlBorder`, mint focused border, error border
  plus written message. Use 16 within sections, 24 between them, 56-unit input height.
- **Motion:** a short seat reposition/count crossfade; no deal triggered by preview
  animation. Preserve readiness/error detection in the start handler.
- **Small screen/accessibility:** preview shrinks or scrolls out of the way first;
  input and Deal remain reachable with keyboard. Preserve KeyboardAvoidingView,
  keyboard dismissal and handled taps. Keep field label, error announcement and focus
  outline; disabled count controls must be truly disabled, not just gray.
- **Important state decision:** blank Deal remains available to show the existing
  validation message. Do not silently disable it and break the validation flow.

### S3. Active Game — main composition

- **Layout/hierarchy:** stable round/Pause header; ordered opponent strip; dominant
  turn/condition ribbon; compact two-pile playing surface; human summary; hand;
  pinned Draw/Play action row. The hand/actions win any competition for vertical space.
- **Information/actions:** show the current player in words, round/eligible count,
  each opponent's name/cards/score, top discard, draw/discard counts, active demand,
  human cumulative score and separate in-hand points. Keep clockwise relative seat order.
  Opponent avatars/cards are informational, not new inspection buttons.
- **Panels/cards/type:** a softly rounded `board` area with a very faint vector line
  motif replaces the oval. Deck and discard have clear labels and different faces.
  Outlined opponent tiles, uncluttered human summary, ivory cards and a fixed action
  dock form one coherent system. Header 18/24; state 15/20; names/counts 13-15;
  score metadata at least 12 where space permits. Large numerals do not replace labels.
- **Colors/spacing:** mint marks the human's legal decision, text/current-turn label
  communicates turn, seat accents identify seats, semantic colors identify conditions.
  Use 8-12-unit gaps in the compact board and 16-unit side padding on small phones.
- **Motion:** selected card lifts and gains a labeled/outlined selected state; card
  flights follow actual anchor positions; bots have a restrained thinking indicator.
  The committed engine state, not an animation callback, determines the screen state.
- **Small screen:** all five bots retain names, counts and scores in a compact strip.
  Reduce avatars/decoration, not essential labels; avoid a giant empty board.
  Keep ordinary seven-card rank/suit corners visible; horizontally scroll larger hands.
- **Accessibility:** preserve full card names, playable/selected descriptions,
  web pressed/disabled semantics, native activation and Enter/Space selection.
  Draw and Play are explicit, sufficiently large alternatives to gestures. Invalid
  feedback is textual and does not replace the persistent pending-condition state.

Illustrative phone structure, not an implementation or fixed-height promise:

```text
┌────────────────────────────────────┐
│ Pause        ROUND 3       4 in play│
│ Nova       Blitz       Echo        │
│ 4 cards    8 cards     2 cards      │
│ 125 pts    240 pts     90 pts       │
├────────────────────────────────────┤
│ YOUR TURN · Stack a 2 or take 6     │
│     [face-down deck] [top discard]  │
│          DECK 22        PILE 9      │
├────────────────────────────────────┤
│ Your name · 85 total · 65 in hand   │
│    [readable, selectable hand] →    │
│       [Take 6]       [Play 2♣]      │
└────────────────────────────────────┘
```

Numbers above are layout examples, not a canonical fixture. A real test fixture
must conserve all 52 cards and derive its values from the engine.

### S3 variants: human turn, bot turn, penalties, skips and suit demands

| Variant | Main information and controls | Presentation and accessibility |
| --- | --- | --- |
| Ordinary human turn | Suit/rank condition, playable cards, Draw or Draw a card, disabled Play until selection | Mint current-turn label; outlined playable corners; selected card lifts above neighbors. Never rely on glow alone. |
| Bot turn | Named bot thinking, current turn, unchanged hand/count information | Muted human action dock with disabled Play/Draw; informational card taps retain existing wait feedback. No fake countdown, thinking percentage or forced delay change. |
| Pending 2 | Affected player, accumulated total, stack option if legal, Take N | Error-tint ribbon with explicit total and draw icon; total always readable without animation. Do not reuse a generic suit-match prompt. |
| Pending Ace | Fixed five, affected player, Ace response or Take 5 | Same condition structure, distinct Ace/fixed-five text. Do not show +10/+15 merely because several Aces were played. |
| Pending skip | Counter with an 8 or Accept skip | Blue skip marker and written instruction; no Draw replacement that incorrectly gives cards. Respect immediate skips already decided by the engine. |
| Called suit | Suit name/symbol and existing legal response instructions | Blue/mint outlined demand chip adjacent to the top card and the main state ribbon. The printed suit on a Jack cannot masquerade as the active demand. |
| Invalid/reshuffled/exhausted pile | Preserve event-specific text and actionable state | Brief secondary feedback region, never a blocking dialog or a second action dispatch. Same body type, 8-unit internal spacing, no color-only error. |

These variants share the main game layout. They are not additional full-screen
animations. At 320x568, prioritize the condition, card identities and action labels;
let secondary event detail wrap/scroll rather than overlap the hand.

### S3a. Eliminated-human spectator state

- **Layout/hierarchy:** keep opponent strip, board, round and active condition; replace
  the human hand/actions with a compact spectator panel.
- **Information/actions:** explicit out-of-game status, retained total, bots continuing,
  Leave and New deal. New deal opens the existing restart confirmation, not a new rule.
- **Visuals/type/colors:** subdued seat identity plus OUT text/icon; `surface` panel,
  20/26 title and 14/20 description; secondary Leave and primary New deal, 12-unit gap.
- **Motion/small screens:** no false human-turn pulse; bot animation remains normal.
  Keep both controls visible without a tall decorative empty-hand region.
- **Accessibility:** no playable-card actions for the eliminated human; announce the
  status once and preserve readable bot turn information and focusable navigation.

### O1. Pause sheet

- **Layout/hierarchy:** existing in-screen sheet, title/round, large Resume, then Restart
  game and Return to Home. On wide screens constrain it to a centered panel, retaining
  modal behavior rather than introducing a sidebar route.
- **Information/actions:** preserve game-in-memory copy and all current callbacks;
  opening the menu pauses bot scheduling, not the engine's rules.
- **Visuals/type/colors/spacing:** opaque-enough `raised` surface, 20-unit radius,
  24/30 title, 15/22 supporting text, mint Resume, outlined alternatives;
  20-unit panel padding, 12 between actions, safe-area bottom clearance.
- **Motion:** fast entry, immediate removal of interactive content on close. Do not
  restore exit-animation DOM that can retain duplicate active controls.
- **Small screen/accessibility:** bounded scroll when needed; all actions reachable.
  Preserve web focus trap, background inert/aria-hidden, Escape, restoration and native
  Back cleanup. Resume is the initial keyboard focus target.

### O2. Restart confirmation

- **Layout/hierarchy:** compact version of the same sheet: question, explicit reset
  consequences, Restart and Cancel. No decorative hero/card stack.
- **Information/actions:** same players, scores reset and eliminated seats dealt back
  in; confirmation dispatches RESTART once. Preserve existing Cancel behavior.
- **Visuals/type/colors/spacing:** 24/30 title; 15/22 message; danger-filled Restart
  with readable light text, outlined Cancel; 20 padding and 12 action gap.
- **Motion/small screens:** same entry/instant teardown as Pause; content scrolls under
  large type. No close-animation delay before another menu can open.
- **Accessibility:** labeled dialog, clear destructive consequence, contained focus,
  Escape/Back dismissal and no background game activation. Preserve the existing
  initial-action focus policy; changing destructive-dialog focus requires explicit review.

### O3. Replace-current-game confirmation

- **Layout/hierarchy:** same confirmation component above setup, not a replacement
  route. Emphasize the existing game will be replaced, not merely the form cleared.
- **Information/actions:** Start new game and Cancel; cancellation preserves typed name,
  count and old game; confirmation uses the existing START_GAME flow.
- **Visuals/type/colors/spacing:** same title/body/button styles as O2, with the current
  confirmation command name retained; 20 padding, 12 gap, no card illustration.
- **Motion/small screens:** dismiss keyboard through existing behavior; bound the sheet
  to usable height. Immediate closed-content teardown prevents duplicates on reopening.
- **Accessibility:** named dialog, preserved focus lifecycle and native Back handling;
  announce replacement consequences without inventing a save option.

### O4. Jack suit selector

- **Layout/hierarchy:** title and concise demand text, compact Jack identity, four equal
  suit choices in a 2x2 grid, then Keep my Jack. Reuse the same sheet on every device.
- **Information/actions:** suit name, symbol, remaining count excluding this Jack;
  preserve tied BEST suggestions. Each explicit Call action commits the existing suit
  choice; cancel does not play or change state. No rank controls or default auto-submit.
- **Visuals/type:** ivory Jack, `raised` options with 12 radius; symbol 36-44, suit 16/22,
  count 13/18. Cards retain standard red/black suit identity; selection uses a separate
  mint outline and a written suggestion badge.
- **Colors/spacing:** 12-unit grid gaps, 16 inside each option, 20 sheet padding;
  `controlBorder` for ordinary choices, mint for BEST, focus blue for keyboard focus.
- **Motion/small screens:** short grid entry without a long cascade; scroll at reduced
  height so the title, all four choices and cancellation remain reachable.
- **Accessibility:** exact Call Spades/Hearts/Clubs/Diamonds names, explicit button focus,
  counts in accessible descriptions, cancellation and sheet focus restoration. A BEST
  suggestion is not a rule restriction or an automatically selected suit.

### O5. Round-end / game-complete overlay

- **Layout/hierarchy:** winner identity and reason first, compact final card and score
  summary in a scrolling detail area; an action footer stays visible outside that area.
- **Information/actions:** authoritative winner and final scored state; Game menu;
  Next Round and See round results for `roundOver`; Game Over - final standings for
  `gameOver`. No Next Round on completed games and no automatic restart.
- **Visuals/type/colors:** same `raised` panel, 20 radius, 28/34 winner title, 14/20 reason,
  13/18 compact score rows, winner icon plus mint emphasis. Clearly mark OUT/protected
  states without changing totals. Never show a provisional pre-penalty score.
- **Spacing/motion:** 16-20 panel padding, 12 footer gaps; compact card on short screens.
  A one-shot bounded celebration may run behind content, never intercepting controls.
- **Small screen/accessibility:** decoration yields to winner text and footer. Keep
  pinned actions and scrollable totals from Phase 5. Preserve existing menu/navigation
  behavior, announce round completion once, and stop all game actions through state.

### S4. Round Results

- **Layout/hierarchy:** compact winner/reason header, aligned player result cards, pinned
  Next Round footer. At wide widths use a bounded result column, not stretched rows.
- **Information/actions:** remaining cards/count, points added and cumulative total in
  separately labeled positions. Preserve WINNER, SAFE, ELIMINATED and sitting-out
  distinctions; already eliminated seats receive no new increment. Preserve sorting.
  Retain alternate See the champion and inline deal-retry behavior when applicable.
- **Cards/panels/type:** consistent identity header, small ivory card strip and score
  meter; labels 13/18, names 16/22, delta 24/30, cumulative total 18/24. Badge placement
  must not squeeze a 14-character name into an unreadable fragment.
- **Colors/spacing:** `surface` cards with a mint winner edge, semantic status badges,
  neutral text for cumulative total; 16 padding, 12 between rows. Dimming a sitting-out
  row cannot erase its readable name/score/status.
- **Motion:** one score reveal from the previous total to the committed total; do not
  treat animated numbers as stored state. Reduced motion shows settled values directly.
- **Small screen/accessibility:** vertically scroll details, horizontally bound long
  card strips, retain the existing extra-card count treatment for more than 14 cards.
  Footer never overlays the final row. Read name, delta, total and status in that order.

### S5. Game Over

- **Layout/hierarchy:** champion identity, restrained winner emblem, round count, then
  final standings; pinned Play again, Players and Home actions. Use the same identity
  and score vocabulary as Results.
- **Information/actions:** state-derived champion, full scores, singular/plural rounds;
  Play again is a fresh same-player game, Players opens setup and Home returns Home.
  Preserve champion-first standings even when the protected champion has a higher total.
- **Cards/panels/type:** no giant mandatory halo; a 64-80-unit avatar/emblem is enough.
  Title 32/38, names 16/22, totals 20/26, metadata 13/18; same row panels as Results.
- **Colors/spacing:** mint winner emphasis, subdued seat accents and explicit ranks,
  24 between hero/list, 12 between rows, 16-20 content padding.
- **Motion/small screens:** one bounded celebration, no endless rotation required.
  Scroll champion/standings without displacing the action dock. Scores above 502 remain
  numerically visible; do not equate red score color with the champion being eliminated.
- **Accessibility:** champion and final state announced once, readable rank/name/total,
  labeled controls and safe focus after replay/navigation; no accessible game actions
  leaking through from a retained route.

### F1 / G1 / D1. Feedback, system surfaces and internal tools

- **Feedback:** reserve one persistent condition ribbon and one secondary event region.
  Keep rank/suit/penalty context readable; display name errors beside the field and deal
  errors above the relevant retry action. Use body/caption tokens, 8-12 spacing,
  semantic text/icon/border combinations, and a short nonblocking fade. On short phones,
  wrap important error text rather than letting single-line truncation hide the action.
- **Navigation guards:** retain existing behavior that opens Pause when leaving the
  active table is prevented. Reuse O1; do not introduce a new quit rule or extra route.
  Browser-owned refresh/close prompts cannot be themed; preserve their semantics.
  No-game redirects and transient route backdrops remain neutral rather than looking
  like crashed/empty redesign screens.
- **Internal debug/unmatched routes:** do not redesign or expose the development lab.
  Preserve production redirect and test-only gating. Do not restore deleted help routes,
  add unavailable controls, or replace router fallback behavior for visual convenience.

## 4. Proposed visual design system — Signal Table

### 4.1 Semantic color tokens

Candidate values below define a coherent direction. Verify contrast in the renderer,
including composited backgrounds, before adopting them; this is not a certification.

| Token/role | Candidate value | Use |
| --- | --- | --- |
| Canvas | `#0B1214` | Global background; low-decoration loading/home/game shell |
| Board | `#102629` | Bounded playing surface, clearly separated from card faces |
| Surface / raised | `#132024` / `#1B2D31` | Form fields, result rows, sheets |
| Primary brand/action | `#9BE7C4` | Main CTA fill and controlled human emphasis |
| On-primary | `#09261C` | CTA text/icons; no pale text on mint |
| Secondary accent | `#9BBFF0` | Supplementary identity/demand accents, not a second competing primary action |
| Text / muted | `#F3F6EE` / `#B5C5C4` | Primary and supporting content |
| Decorative border | `#425C60` | Nonessential surface dividers only |
| Control border | `#6F9295` | Input/button boundaries that must remain distinguishable |
| Focus | `#A8C9FF` | Keyboard ring separate from selected mint treatment |
| Error surface / text | `#672C36` / `#FFD9DB` | Validation, draw penalty and destructive confirmation |
| Warning surface / text | `#463A1A` / `#FFD887` | Caution/high-score context, always labeled |
| Skip/info surface / text | `#1C344D` / `#AED3FF` | Skip or informational condition |
| Card face / edge | `#FFF8EC` / `#D6D0C4` | Standard readable cards |
| Red suit / dark suit | `#B52F3C` / `#172528` | Hearts/diamonds versus clubs/spades on ivory |
| Card back | `#183B3E` | Fine mint registration pattern; no visually busy lattice |
| Scrim | Near-black at approximately 64% | Separate sheet from table without making sheet text transparent |

Use six stable seat accents derived from mint, blue, coral, violet, ochre and teal.
Retain seat-index identity, names, bot indicators and active/OUT text so color is never
the only identifier. Do not use seat accent to reinterpret the scoring threshold.

### 4.2 Typography, spacing and size

Use the installed **Outfit** family for Direction A: 800 for brand/major numerals,
700 for headings/actions, 600 for labels and 400/500 for body. Do not add a font package.
Playfair remains available for B/C; unneeded weights can only be removed later after
approval and measurement, not during this preparation task.

| Role | Nominal size / line height |
| --- | --- |
| Brand numeral | 64-88 / 72-96; responsive, decoration yields first |
| Screen/result hero | 28-32 / 34-40 |
| Section/dialog heading | 20-24 / 26-30 |
| Main score/delta | 24-32 / 30-38 |
| Action/input | 16-17 / 22-24 |
| Body | 15-16 / 22-24 |
| Metadata | 12-13 / 16-18; avoid shrinking critical labels below 12 |
| Card corner rank | Approximately 14-22 depending on card width; rank/suit remains crisp |

Spacing scale: 4, 8, 12, 16, 20, 24, 32, 48 logical units. Use 16 side padding on
small phones, 20-24 normally, and explicit bounded columns on wide screens. Prefer
12/16/20-radius components over universal pills; reserve a pill for compact statuses.
Use 1-unit borders, a 2-unit focus ring with 2-unit clearance, and modest platform
shadow/elevation tokens. Avoid stacked glows and shadows on every nested element.

### 4.3 Component and state recipes

| Element/state | Specification |
| --- | --- |
| Primary action | Mint fill, dark text, 52-56 target height, 12 radius, 16-unit normal horizontal padding; 48 minimum compact height. One primary action per decision area. |
| Secondary action | Raised fill or transparent surface, readable border, light text; same height/alignment as adjacent primary. Icon-only controls have a clear name and at least a 48-unit target. |
| Destructive action | Error-surface fill and light text, explicit label and consequence; no generic red action substituted for an unrelated draw/play command. |
| Playing card | Keep 1:1.42 ratio, standard rank/suit identity, both corner indices, clear back/face distinction and existing effect identities. Simplify art; never use color/artwork to disguise rank/suit. |
| Effect badges | Keep +2, +5, SKIP, WILD and WIN meanings. Clearly distinguish draw effects from hand-point values; A-spades is not a five-point card. Mini result cards can omit tiny unreadable badges. |
| Name field | 56-unit row, full-height editable area, persistent label/counter, neutral control border; focus ring/border and an error message, not placeholder-as-label. |
| Panel/sheet | Opaque-enough surface, one border/shadow layer, consistent radius/padding; bounded content scrolling and pinned footer where needed. |
| Playable | Visible corner/edge cue and accessible playable description; not merely a brightness increase. |
| Selected | Strong outline plus lift, top stacking and native/web state semantics. Preserve tap/reselect behavior and explicit Play. |
| Focused | Distinct external blue ring, with reserved clipping clearance. Focus and selection can coexist. |
| Disabled | Written context where needed, muted styling plus actual disabled semantics/handler protection; retain enough label legibility. |
| Pressed | Small scale/tonal change; no layout shift or duplicate gesture callback. |
| Loading | Real readiness or pending UI transition only; no invented gameplay/network spinner. Prevent duplicate start/restart through existing safeguards. |
| Error | Icon, concise text and border/tint; messages remain associated with the relevant control and announced appropriately. |
| Eliminated/protected | OUT/ELIMINATED or SAFE/WINNER text plus shape/icon; preserve accurate totals beyond a visually clamped 502 meter. |

## 5. Reusable component plan and feasibility

Reuse the behavioral contracts; redesign presentation substantially where needed.

| Existing piece | Plan |
| --- | --- |
| `Buttons`, `Backdrop`, theme tokens | Reuse component responsibilities and callbacks; replace visuals with the approved semantic tokens. Retain accessibility and press protections. |
| `PlayingCard`, `SuitIcon`, `Icon` | Reuse canonical rank/suit inputs, ratio and vector approach. Redesign faces/backs and badge placement; refine existing SVG paths rather than importing an icon library. |
| `Avatar`, `OpponentSeat`, `ScoreBar` | Reuse identity, seat indexing, score inputs and OUT/current status. Redesign visual density and label alignment; keep actual score readable beyond the capped meter. |
| `Hand` / internal `HandCard` | Preserve stable IDs, display sorting, gesture arbitration and activation callbacks. Change visual geometry only with hit-testing, clipping and long-hand regression checks. |
| `Piles`, `TableHud` | Reuse action/count/condition inputs; redesign the board arrangement and message hierarchy. Rules remain in `getPlayableCards`/engine, not in replacement UI components. |
| `Sheet`, `SuitPicker`, `RoundEndOverlay` | Reuse visible/open/close/choice contracts and pinned-action behavior. Preserve `useSheetAccessibility`; restyle and bound the content, without reintroducing interactive exit leftovers. |
| `Anchor`, `FlightLayer` | Reuse measurement/flight contract and face-down drawn-card privacy. Keep coordinate IDs and completion cleanup; remeasure if a future layout changes actual positions. |
| `useCountUp`, haptics | Retain presentation-only counting and safe platform haptic behavior. Final numbers and actions come from state, not the effect. |

Possible new **presentational** components, only when they reduce duplication:

- `ScreenFrame`/`ActionDock`: shared safe-area shell, content width and pinned footer.
- `PlayerSummary`: name, bot/current/OUT state and correctly labeled score/card counts.
- `ConditionRibbon`: one presentation for ordinary, draw, skip and suit-demand states;
  receives already derived state/commands, not an independent legality engine.
- `ScoreResultRow` and `StatusBadge`: consistent round/final score/status presentation.
- `ConfirmContent`: shared confirmation layout inside the existing Sheet.

Keep non-route components outside `src/app/`. Do not create a separate stateful game
controller, theme-driven GameProvider remount, new navigation system or design-system
framework. Keep new abstractions small; existing components may already suffice.

The installed Expo Linear Gradient, React Native SVG, Reanimated 4.7, Gesture Handler,
Worklets, safe-area context, haptics and font packages support all three directions.
**No additional dependency is currently necessary.** No Skia/canvas renderer, Lottie,
blur package, icon font, UI kit, remote avatar service or new gesture library is proposed.
Avoid depending on APIs added after the installed package versions. Any later API use
must be checked against SDK 58/current installed-package documentation first.

## 6. Animation and interaction plan

| Interaction | Proposed visual treatment | Behavior that remains fixed |
| --- | --- | --- |
| Button press | 80-120 ms press response, subtle return | Existing command/cooldown/snapshot protection; never another dispatch on animation end |
| Selection/reselection | 120-180 ms outline/lift transition; reserve at least 34 units above the hand including focus clearance | Tap does not auto-play/deselect; Play and existing upward swipe remain alternatives |
| Dealing/hand layout | 240-420 ms move/settle, modest stagger bounded for a large hand | Exactly the committed cards and IDs; no artificial deal completed state |
| Draw/penalty flight | 300-420 ms face-down flight, limited visual pieces for large penalties | Actual drawn quantity/counter changes immediately from the engine |
| Invalid move | Brief small movement or tint plus persistent-enough readable text | No selection/play of an illegal card; existing feedback cleanup on valid play/turn/round changes |
| Sheet | 180-240 ms entry; immediate interactive teardown on dismissal | Focus containment/restoration, Escape/Back, cancellation and duplicate prevention |
| Turn/bot state | Short highlight change; low-amplitude thinking indicator | Existing 900 ms bot scheduler and focus/menu cancellation |
| Results | One bounded numeric reveal, optionally 500-900 ms | Stored points/totals never count twice; navigation is not gated by the reveal |
| Round/game finish | Brief emblem/limited clipped celebration, no required endless halo | Result overlay appears from committed phase; terminal penalties already resolved |

Motion is subordinate to information. Under reduced-motion preferences, use immediate
selection/settled scores and simple crossfades; omit flights, shake, repeated pulses
and confetti where appropriate. Preserve the meaning of the action without requiring
motion. Verify reduced-motion support in the installed Reanimated API before implementation.

Do not change current pan thresholds/competing-gesture logic just to make a new card
shape feel different. Keep horizontal scroll from triggering vertical play, prevent
key-repeat submissions, and preserve the 350 ms human action guard. Keep JS/UI-thread
boundaries and flight cleanup intact. Do not dispatch from layout measurement or a timer
introduced for decoration. Preserve explicit ROUND_START transient-state cleanup.

## 7. Responsive design requirements

| Viewport | Layout target and acceptance |
| --- | --- |
| 320x568 | Compact header/opponent strip; condition and action labels readable; seven starting cards identifiable; large hand scrolls; Next Round/replay controls stay in usable bounds. Remove decorative space before reducing text. |
| 375x812 | Reference phone composition; balanced board/hand and clear selected card; input and dock usable under reduced-height editing. |
| 430x932 | Increase breathing space/card size moderately, not empty felt area; keep actions within easy thumb reach. |
| 768x1024 | Bounded game region around 720-768 units; setup/home/results columns about 560-640; shared components remain recognizable. |
| 1365x900 | Center a board no wider than roughly 960 units; keep results/form content narrower. Use side margins as negative space, not an invented chat/leaderboard sidebar. |

Targets are content constraints, not five independent designs. Use actual available
height after safe areas and keyboard, not screen width alone or the current `<650`
condition as a permanent design model. The native orientation contract stays portrait;
desktop web may naturally be landscape.

An illustrative short-screen budget is a 48-unit header, approximately 76-unit
opponent strip, 36-unit condition, compact 84-96-unit pile region, 36-unit human summary,
roughly 112-120-unit hand region and 52-unit action row, plus measured gaps/insets.
This is a feasibility budget, not a fixed-height stack to copy blindly. Test real font
metrics and five bots before approving final dimensions. At larger font/display scales,
allow the informational region to scroll while keeping the current condition and actions
reachable; do not silently omit opponents or shrink all text.

Seven normal cards should expose their rank/suit corners without forced tiny scaling.
For larger hands preserve bounded horizontal scrolling and selection exposure. Overlap
means a card's exposed strip can be smaller than its full hit rectangle: test actual
touches and do not claim that overlapping cards all provide independent 48-unit targets.
If the approved geometry fails phone usability, revisit the overlap/scroll tradeoff
without introducing a new play gesture or weakening card-interaction tests.

Give scroll content bottom clearance above pinned docks. Keep focus/selection outlines
inside a reserved area rather than clipping them with a blanket root overflow rule.
Only decorative layers may be clipped to control overflow. Repositioning a seat, hand
or pile must preserve or update its measured flight anchor, especially after resizing
or any future scrolling of the board region.

## 8. Accessibility requirements

- Aim for at least 4.5:1 normal-text contrast, 3:1 large-text contrast and 3:1 essential
  control/state boundaries; measure actual composited surfaces and gradients. Do not
  infer contrast from token names or apply opacity to an entire row without checking text.
- Primary/secondary actions and intended icon touch areas target at least 48x48 logical
  units. Preserve name-field hit area and label/counter separation. Test exposed card
  hit areas independently of their bounding boxes.
- Keep meaningful names for Your name, count controls, Game menu, Draw, Play with rank/suit,
  Take N, Accept skip, every Call suit option, navigation and confirmations. Do not replace
  them with unlabeled icon-only artwork or put English control names into raster assets.
- Preserve web Enter/Space selection, pressed/disabled semantics and native activation
  actions. Make selected and focused states distinguishable without relying only on color.
- Dialog focus stays inside, returns appropriately, and background controls are inert/
  hidden on web. Keep native modal/back semantics and validate TalkBack separately;
  browser DOM behavior is not proof of native screen-reader behavior.
- Present turn, pending quantity, winner/protection and elimination as text plus symbols.
  Avoid announcing every animation frame or every increment of a score reveal.
- Announce invalid name/action and round completion meaningfully; do not continuously
  announce decorative thinking dots, card backs or confetti. Preserve correct reading
  order when layout changes on desktop.
- Test 14-character and whitespace-trimmed names, multiple WINNER/SAFE/OUT badges, high
  scores and large hands. Use wrapping/reflow before unnecessary truncation; retain the
  full accessible name where compact visual truncation remains unavoidable.
- Test increased font/display sizes and reduced motion on physical Android. Do not
  promise WCAG conformance or native accessibility certification from this plan alone.

Reference guidance: [W3C contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html),
[W3C buttons](https://www.w3.org/WAI/ARIA/apg/patterns/button/),
[React Native accessibility](https://reactnative.dev/docs/accessibility), and
[Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps).

## 9. Technical implementation boundaries

### Protected behavior: no visual redesign edits

- All `src/logic/`: `constants.js`, `deck.js`, `rules.js`, `scoring.js`, `engine.js`,
  `bot.js`, `setup.js`. No rule values, bot heuristics, RNG, dealer/starter or scoring changes.
- All `src/state/`: `GameContext.js`, `gameReducer.js`, `guardedDispatch.js`,
  `actionGuard.js`. No new store, provider relocation/remount or action format changes.
- `src/hooks/useBotTurns.js`, `scheduleBotTurn.js`, `useSheetAccessibility.js`:
  retain scheduling, snapshot validity, cancellation and focus/Back cleanup.
- `src/testing/gameHarness.js`: retain dev/web/explicit-flag gates, canonical fixture
  validation, detached reads and production exclusion. Do not make fixture loading a
  production action or a new way for the redesigned UI to initialize games.
- Logic tests, existing assertion strength, bot names/collision handling and rule
  interpretations stay intact. Do not hide failures by disabling tests or warnings.

### Mixed screen files need surgical presentation changes

`game.js` contains action callbacks, guard use, event effects, bot enabling, navigation
prevention, anchor registry and cleanup as well as JSX/styles. Preserve those behaviors.
Similarly preserve setup validation/start detection, results NEXT_ROUND/redirect effects,
and Game Over replay/navigation effects. Passing existing callbacks to presentation
components is acceptable; moving their ownership/timing into a new controller is not.

The sole GameProvider remains above the existing Expo Router Stack. Keep route paths
and push/replace/dismiss behavior, focused-game protection, setup Back, sheet Back/Escape
and Home retention. New UI does not imply a new route, bottom tab bar or a settings page.

Do not add persistence, multiplayer, voice/chat, onboarding/how-to-play, sound settings,
accounts, achievements, monetization or an in-app debug/test menu. Status explanations
for the current legal action are required gameplay information, not a new help feature.

Do not hand-edit generated native projects. Any later necessary splash/status-bar/app
asset change must use the existing Expo configuration and requires its own verification.
Keep the JS architecture; a TypeScript migration or React Compiler warning cleanup is
not a prerequisite for this visual redesign.

## 10. Files expected to change after approval

No file in this list is changed by this preparation task.

| Area | Expected presentation changes |
| --- | --- |
| Tokens/helpers | `src/ui/theme.js`; presentation-only portions of `src/ui/cards.js` and `events.js` if necessary. Preserve sorting, value delegation and command meaning; keep `players.js` names/index mapping. |
| Shared UI | `src/components/Buttons.js`, `Backdrop.js`, `PlayingCard.js`, `SuitIcon.js`, `Icon.js`, `Avatar.js`, `ScoreBar.js`, `Sheet.js`, `SuitPicker.js`, `Confetti.js` |
| Table UI | `src/components/game/Hand.js`, `OpponentSeat.js`, `Piles.js`, `TableHud.js`, `RoundEndOverlay.js`; `FlightLayer.js`/`Anchor.js` only if presentation geometry genuinely requires measured-coordinate adaptation |
| Screens | Presentation portions of `src/app/index.js`, `setup.js`, `game.js`, `results.js`, `game-over.js` |
| Root appearance | `src/app/_layout.js` only if approved font/status-bar/background presentation needs it; provider and navigator behavior protected |
| Optional small components | New presentational modules under `src/components/` or `src/components/game/`, as described in section 5 |
| Tests/docs | Relevant E2E helpers/specs for geometry/semantic changes, additional regressions, screenshot evidence and `tests/e2e/README.md`; retain all existing coverage and logic assertions |
| Conditional assets and platform appearance | `assets/` or `app.json` only for separately agreed icon/splash or platform-appearance changes, including a light-direction configuration review if Paper Club is chosen. No asset generation, package/config or lockfile changes are needed by the default recommendation. |

`package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.js`, protected
logic/state/hooks, development tools and production gates should need no redesign edits.
Any exception must be justified by a separately reviewed functional need, not styling.

## 11. Testing and regression strategy

### Approval and sequencing

1. Approve one visual direction and the preservation boundaries in this brief.
2. Before app implementation, review detailed designs for a normal phone, 320x568 with
   five bots, a large hand, a pending penalty, Jack choice, results and desktop. Confirm
   palette contrast, typography and the measured vertical budget.
3. After that review, implement semantic tokens/shared visual primitives first, then
   Home/setup, active game, overlays, results and Game Over. Use incremental reviewable
   changes and run affected existing tests at each step.
4. Refresh final visual evidence only after functionality, semantics and layout pass.
   No approval in this document is implied by elapsed time or by passing old tests.

### Existing coverage to preserve

| Coverage | Recorded baseline |
| --- | --- |
| Setup/smoke browser cases | 17 |
| Core gameplay | 14 |
| Special cards | 34 |
| Scoring/elimination/progression | 29 |
| UI/mobile/stability | 22 |
| Total browser cases | 116 |
| Logic/regression tests | 72, including a 500-seeded-full-game simulation test |

These baseline results are recorded in the existing Phase 5 artifacts. Full suites
are not rerun merely to create this document; later implementation must rerun them.
TypeScript currently parses JS with `allowJs` and `checkJs:false`; do not describe that
check as full static typing. Existing lint baseline is 42 warnings, not a zero-warning
project. Preserve warning visibility and report any new findings separately.

### Selector and geometry strategy

- Continue actual Expo Web Playwright interactions and accessible roles/names. The DOM
  uses React Native Web output; do not assume standard input/button markup without
  inspection. Router retains hidden routes, so scope to the visible screen/dialog.
- Tests currently include `getByText` strings, ancestor traversal for score rows,
  card geometry/matrices, card-role counts and card/pile hit-testing. A different panel
  structure can legitimately require selector/helper adaptation. Keep the same assertion
  meaning: actual player-specific total, exact selected card, valid touch point, state
  integrity and successful navigation. Do not replace these with mere page visibility.
- Keep accessible command names where practical. Any wording update needs a semantic
  map and equivalent assertions; broad regexes, `force` clicks or retries must not mask
  a regression. Do not add production test IDs or test-only behavior to make a visual pass.
- Preserve independent fixtures that conserve all 52 canonical cards; setup/deal tests
  continue using the real form. Do not mock the engine/bots/flow or inject scored terminal
  state as proof that a redesigned interaction works.
- Wait for actionable controls, settled measured geometry, finite CSS entrances and
  final displayed totals. Use the test clock for real scheduler deadlines, not arbitrary
  sleeps. Do not turn screenshots into the only acceptance test: current tests capture
  images, not a complete automated pixel-diff visual baseline.
- Cover both human and bot winners, exact/above/below 502, protected winners, consecutive
  elimination, final penalties, rapid submissions, restart, next round and spectator flow.
- Add/retain reduced motion, text scaling, focus order, 14-character name/badge reflow,
  large-hand hit testing and responsive/keyboard checks for the new composition.

### Verification commands after approved implementation

Run from the workspace root, using the existing npm scripts:

```sh
npm run test:e2e:phase1
npm run test:e2e:phase2
npm run test:e2e:phase3
npm run test:e2e:phase4
npm run test:e2e:phase5
npm run test:e2e
npm run test:logic
npm run typecheck
npm run lint
```

Focused suites may be used during iterations; the full suite covers them all before
completion. `test:logic` includes the 500 seeded games. Do not start a second server
on the E2E port or change `reuseExistingServer:false` to conceal an environment mismatch.
Keep screenshots, traces and console/page/network diagnostics in the existing artifact
structure. Compare new designs at all five viewports and inspect intermediate motion
for overflow as well as settled screenshots.

Repeat the existing production export/verification workflow, including production
Home/setup/game, direct debug-route redirection, absent observer/fixture markers,
no excluded features, and no console/page/network failures. No deployment is implied.

Physical Android acceptance remains separate: IME opening/dismissal, hardware/gesture
Back, safe areas/navigation bars, font/display scaling, TalkBack reading and modal
behavior, touch/swipe/scroll arbitration, native frame performance and cleanup through
longer real sessions. Browser viewport simulation cannot certify those behaviors.

## 12. Potential risks and approval decisions

| Risk | Constraint/mitigation |
| --- | --- |
| Attractive layout obscures game state | Review pending 2/Ace/skip/suit states before polishing empty/default screens; keep one clear decision region. |
| Compact layout regresses Phase 5 fixes | Budget real content/safe areas; pin actions, bound detail scrolling, test five bots and 20-card hands at 320x568. |
| Card restyling changes identity or hits | Preserve ratio/rank/suit/IDs, explicit Play and gesture arbitration; inspect exposed hit regions and focus clearance. |
| Animation alters timing or retains old controls | State remains authoritative; keep scheduler/guards and immediate interactive sheet teardown; test rapid reopening. |
| Layout extraction resets game or bot state | Keep provider, effect ownership, routing/focus hooks and snapshot guards; extract presentation only. |
| Anchor movement produces wrong card flights | Preserve registry IDs/coordinate space and verify resize/scroll positions rather than copying offsets. |
| Screen-reader regressions from decorative layers | Keep decoration noninteractive, retain semantic text and modal lifecycle, test keyboard plus physical TalkBack. |
| Score visuals imply changed rules | Keep deltas/totals separate, retain protected-winner states and exact engine results; do not promise an under-502 champion universally. |
| Pixel/copy changes are mistaken for functional regressions | Review helper coupling and semantic equivalents; never delete/weaken rules, totals, bounds or interaction assertions. |
| New font/effect packages expand scope or hurt performance | Use installed fonts/SVG/Reanimated; no additional dependency is justified for the proposed directions. |
| Existing warnings are hidden by a redesign | Preserve the 42-warning lint baseline visibility; document the known opacity warning and avoid broad unrelated compiler rewrites. |
| Native behavior inferred from web | Separate recorded Chromium evidence from Android phone acceptance and performance measurements. |
| Discovery accidentally becomes implementation | This task creates only this brief. Existing working-tree changes belong to earlier phases and must be preserved. |

Approval requested: choose **Signal Table**, **Paper Club**, or **Velvet Circuit**.
Recommendation: **Signal Table**, using the specified dark graphite/mint system and
bounded mobile decision layout. Direction approval should precede detailed visual
review; neither approval step permits game-rule/state rewrites. No application
implementation, dependency installation, commit or push has been performed for this brief.
