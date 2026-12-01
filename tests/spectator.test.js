const test = require('node:test');
const assert = require('node:assert/strict');
const { scheduleSpectatorRound } = require('../src/hooks/scheduleSpectatorRound');
const { gameReducer } = require('../src/state/gameReducer');
const { createGame, playCard } = require('../src/logic/engine');
const { seeded } = require('../src/testing/gameHarness');

function endedRound() {
  let state = createGame([{ name: 'Player' }, { name: 'Nova', isBot: true }, { name: 'Blitz', isBot: true }], seeded(1));
  state.players[0].score = 502;
  state.players[0].eliminated = true;
  state.players[0].hand = [];
  state.players[1].hand = [{ id: '7H', rank: '7', suit: 'hearts' }];
  state.currentPlayer = 1;
  return playCard(state, { cardId: '7H' });
}

test('spectator round timer dispatches NEXT_ROUND once with its original snapshot', () => {
  const state = endedRound();
  const actions = [];
  let fire;
  const cleanup = scheduleSpectatorRound(state, (action) => actions.push(action), (fn, delay) => {
    fire = fn; assert.equal(delay, 3000); return 1;
  }, () => {});
  fire(); fire();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].expectedState, state);
  const next = gameReducer(state, actions[0], seeded(2));
  assert.equal(next.round, 2);
  assert.equal(next.phase, 'playing');
  assert.deepEqual(next.players.map((p) => p.score), state.players.map((p) => p.score));
  assert.deepEqual(next.players.map((p) => p.hand.length), [0, 7, 7]);
  assert.equal(gameReducer(next, actions[0]), next, 'stale timer cannot redeal twice');
  cleanup();
});

test('pause/unmount cancellation prevents even an already queued spectator callback', () => {
  let fire, cancelled;
  const actions = [];
  const cleanup = scheduleSpectatorRound(endedRound(), (a) => actions.push(a), (fn) => { fire = fn; return 7; }, (id) => { cancelled = id; });
  cleanup(); fire();
  assert.equal(cancelled, 7);
  assert.equal(actions.length, 0);
});

test('human rounds, ongoing turns, game over and failed redeals never auto-advance', () => {
  const ended = endedRound();
  const humanActive = structuredClone(ended);
  humanActive.players[0].eliminated = false;
  for (const state of [null, humanActive, { ...ended, phase: 'playing' }, { ...ended, phase: 'gameOver' }, { ...ended, lastEvent: { type: 'INVALID' } }]) {
    assert.equal(scheduleSpectatorRound(state, () => assert.fail('unexpected dispatch'), () => assert.fail('unexpected timer')), undefined);
  }
});
