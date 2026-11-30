const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/logic/engine');
const { buildGameRecord } = require('../src/services/gameRecord');

const c = (rank, suit) => ({ id: rank + suit[0].toUpperCase(), rank, suit });

// Use production round transitions and scoring to finish a controlled game.
function finishedGame(winnerIndex = 1, rounds = 3) {
  let state = E.createGame([
    { name: 'Nawal' }, { name: 'Nova', isBot: true }, { name: 'Echo', isBot: true },
  ], () => 0.5);
  for (let round = 1; round <= rounds; round++) {
    state.currentPlayer = winnerIndex;
    state.players.forEach((player, index) => {
      player.hand = index === winnerIndex ? [c('5', 'hearts')] : [c('K', 'clubs')];
      if (round === rounds && index !== winnerIndex) player.score = index === 0 ? 500 : 510;
    });
    state.discardPile = [c('9', 'hearts')];
    state = E.playCard(state, { cardId: '5H' });
    if (round < rounds) state = E.nextRound(state, () => 0.5);
  }
  assert.equal(state.phase, 'gameOver');
  return state;
}

test('builds the exact history shape with the winner, human, all scores and flags', () => {
  assert.deepEqual(buildGameRecord(finishedGame()), {
    winnerName: 'Nova', winnerIsBot: true, humanName: 'Nawal', playerCount: 3, rounds: 3,
    players: [
      { name: 'Nova', isBot: true, score: 0, eliminated: false },
      { name: 'Nawal', isBot: false, score: 510, eliminated: true },
      { name: 'Echo', isBot: true, score: 520, eliminated: true },
    ],
  });
});

test('identifies a human winner and includes the final first round', () => {
  const record = buildGameRecord(finishedGame(0, 1));
  assert.equal(record.winnerName, 'Nawal');
  assert.equal(record.winnerIsBot, false);
  assert.equal(record.humanName, 'Nawal');
  assert.equal(record.rounds, 1);
});

test('uses player identity rather than seat order, name or the lowest score', () => {
  const state = finishedGame();
  state.players[1].score = 600; // protected round winners can exceed 502
  state.players[2].name = state.players[1].name;
  state.players.reverse();
  const record = buildGameRecord(state);
  assert.equal(record.winnerIsBot, true);
  assert.equal(record.humanName, 'Nawal');
  assert.deepEqual(record.players.map((p) => p.score), [510, 520, 600]);
  assert.equal(record.players[2].eliminated, false);
});

test('retains players eliminated in earlier rounds with their stored scores', () => {
  const state = finishedGame();
  state.players[0].score = 700;
  state.roundResult.eliminatedIds = ['p2'];
  const record = buildGameRecord(state);
  assert.equal(record.playerCount, state.players.length);
  assert.deepEqual(record.players.find((p) => p.name === 'Nawal'), {
    name: 'Nawal', isBot: false, score: 700, eliminated: true,
  });
});

test('does not add finishedAt or expose state fields', () => {
  const state = finishedGame();
  state.finishedAt = 'must not be copied';
  const record = buildGameRecord(state);
  assert.equal(Object.hasOwn(record, 'finishedAt'), false);
  assert.equal(Object.hasOwn(record.players[0], 'hand'), false);
});

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

test('does not mutate state and returns detached player objects', () => {
  const state = finishedGame();
  const before = structuredClone(state);
  deepFreeze(state);
  const record = buildGameRecord(state);
  record.players[0].name = 'Changed';
  record.players.reverse();
  assert.deepEqual(state, before);
});

test('rejects missing or unknown winners without falling back to roundResult', () => {
  for (const winnerId of [undefined, null, '', 'unknown']) {
    const state = finishedGame();
    state.winnerId = winnerId;
    assert.throws(() => buildGameRecord(state), /winnerId must identify a player/);
  }
});

test('rejects invalid and incomplete states', () => {
  for (const state of [null, undefined, [], 42, 'gameOver', {}]) {
    assert.throws(() => buildGameRecord(state), /Invalid game state/);
  }
  for (const phase of ['playing', 'roundOver', undefined]) {
    assert.throws(() => buildGameRecord({ ...finishedGame(), phase }), /gameOver/);
  }
  for (const round of [undefined, 0, -1, 1.5, '3', NaN, Infinity]) {
    assert.throws(() => buildGameRecord({ ...finishedGame(), round }), /round must/);
  }
  for (const players of [undefined, null, {}, [], [finishedGame().players[0]]]) {
    assert.throws(() => buildGameRecord({ ...finishedGame(), players }), /players must/);
  }
});

test('rejects malformed players instead of coercing missing scores or flags', () => {
  const invalidFields = {
    id: [undefined, '', 0], name: [undefined, '', ' ', 42],
    score: [undefined, '510', NaN, Infinity, -1, 1.5],
    isBot: [undefined, 1, 'true'], eliminated: [undefined, 0, 'false'],
  };
  for (const [field, values] of Object.entries(invalidFields)) {
    for (const value of values) {
      const state = finishedGame();
      state.players[0][field] = value;
      assert.throws(() => buildGameRecord(state), /each player needs/, field);
    }
  }
  for (const player of [null, undefined, []]) {
    const state = finishedGame();
    state.players[0] = player;
    assert.throws(() => buildGameRecord(state), /each player needs/);
  }
});

test('rejects duplicate ids and missing or ambiguous human identity', () => {
  const duplicate = finishedGame();
  duplicate.players[2].id = duplicate.players[1].id;
  assert.throws(() => buildGameRecord(duplicate), /duplicate player id/);
  for (const isBot of [true, false]) {
    const state = finishedGame();
    state.players.forEach((p) => { p.isBot = isBot; });
    assert.throws(() => buildGameRecord(state), /exactly one human/);
  }
});

test('rejects an eliminated winner or multiple surviving players', () => {
  const eliminated = finishedGame();
  eliminated.players[1].eliminated = true;
  assert.throws(() => buildGameRecord(eliminated), /only non-eliminated player/);
  const multiple = finishedGame();
  multiple.players[0].eliminated = false;
  assert.throws(() => buildGameRecord(multiple), /only non-eliminated player/);
});
