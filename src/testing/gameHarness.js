const { createDeck } = require('../logic/deck');
// Explicit opt-in development-web test instrumentation. Never installed by a normal build.
function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Only the opt-in dev/web provider calls this module. Fixtures are canonical,
// conserved mid-round positions; no production reducer action accepts them.
function validateFixture(state) {
  if (!state || state.phase !== 'playing' || !Array.isArray(state.players) || state.players.length < 2 || state.players.length > 6 ||
      !Number.isInteger(state.currentPlayer) || !state.players[state.currentPlayer] || state.players[state.currentPlayer].eliminated ||
      !Array.isArray(state.drawPile) || !Array.isArray(state.discardPile) || !state.discardPile.length ||
      state.players.some((p, i) => p.id !== `p${i}` || typeof p.name !== 'string' || typeof p.isBot !== 'boolean' ||
        typeof p.eliminated !== 'boolean' || !Number.isFinite(p.score) || p.score < 0 || !Array.isArray(p.hand))) throw new Error('Invalid E2E fixture');
  const deck = createDeck();
  const canonical = new Map(deck.map((c) => [c.id, c]));
  const cards = [...state.drawPile, ...state.discardPile, ...state.players.flatMap((p) => p.hand)];
  if (cards.length !== 52 || new Set(cards.map((c) => c?.id)).size !== 52 || cards.some((c) =>
    !canonical.has(c?.id) || canonical.get(c.id).rank !== c.rank || canonical.get(c.id).suit !== c.suit)) throw new Error('Fixture must conserve all 52 canonical cards');
  if (!Number.isInteger(state.pendingDraw) || state.pendingDraw < 0 || typeof state.pendingSkip !== 'boolean' ||
      ![null, 'two', 'ace'].includes(state.pendingType) || ![null, 'spades', 'hearts', 'clubs', 'diamonds'].includes(state.chosenSuit)) throw new Error('Invalid fixture effects');
  return state;
}
function createGameHarness() {
  let seed;
  const states = [];
  const copy = (value) => JSON.parse(JSON.stringify(value));
  return {
    reduce(state, action, reducer) {
      if (action?.type === '__E2E_FIXTURE__') {
        if (action.expectedState !== state) return state;
        return copy(validateFixture(action.fixture));
      }
      return reducer(state, action, this.rngFor(action));
    },
    rngFor(action) {
      return Number.isInteger(seed) && ['START_GAME', 'RESTART', 'NEXT_ROUND'].includes(action?.type) ? seeded(seed) : undefined;
    },
    record(state) { if (states.at(-1) !== state) states.push(state); },
    attach(target, dispatch) {
      const api = {
        setSeed(value) { if (!Number.isInteger(value)) throw new Error('Expected integer seed'); seed = value; },
        loadFixture(fixture) {
          validateFixture(fixture);
          dispatch({ type: '__E2E_FIXTURE__', fixture: copy(fixture), expectedState: states.at(-1) });
        },
        read() { return copy({ version: states.length - 1, state: states.at(-1) ?? null }); },
        history() { return copy(states); },
        // Used ONLY for direct stale/illegal-action regression probes. Ordinary play uses UI.
        dispatch(action, version = states.length - 1) {
          if (!Number.isInteger(version) || version < 0 || version >= states.length) throw new Error('Unknown version');
          dispatch({ ...action, expectedState: states[version] });
        },
      };
      target.__CARD502_TEST__ = api;
      return () => { if (target.__CARD502_TEST__ === api) delete target.__CARD502_TEST__; };
    },
  };
}
module.exports = { seeded, createGameHarness, validateFixture };
