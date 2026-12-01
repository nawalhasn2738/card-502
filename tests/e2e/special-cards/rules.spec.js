const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');
const { handPoints } = require('../../../src/logic/scoring');

test.afterEach(async ({ page, diagnostics }, info) => {
  const states = await S.history(page);
  await info.attach('special-card-state-history', { body: JSON.stringify(states, null, 2), contentType: 'application/json' });
  states.filter(Boolean).forEach(S.integrity);
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

test('2s stack across four players to eight; human draws the full total and loses the turn', async ({ page }) => {
  const initial = await S.load(page, { hands: [['2S', '5C'], ['2H', '6D'], ['2C', '8D'], ['2D', '3H']] });
  let next = await S.play(page, '2S');
  expect([next.state.pendingDraw, next.state.pendingType, next.state.currentPlayer]).toEqual([2, 'two', 1]);
  for (const [seat, total, id] of [[2, 4, '2H'], [3, 6, '2C'], [0, 8, '2D']]) {
    next = await S.bot(page);
    expect([next.state.pendingDraw, next.state.currentPlayer, S.R.topCard(next.state).id]).toEqual([total, seat, id]);
  }
  await expect(S.button(page, 'Take 8')).toBeVisible();
  const taken = await S.action(page, 'Take 8');
  expect(taken.state.players[0].hand).toHaveLength(9);
  expect(taken.state.drawPile).toHaveLength(initial.state.drawPile.length - 8);
  expect([taken.state.pendingDraw, taken.state.pendingType, taken.state.currentPlayer]).toEqual([0, null, 1]);
  await S.visibleState(page, taken.state);
});
test('Ace of Spades and all three counter Aces stack to twenty before the draw', async ({ page }) => {
  const initial = await S.load(page, { hands: [['AS', '9C'], ['AH', '6D'], ['AD', '4C'], ['AC', '3H']] });
  let next = await S.play(page, 'AS');
  expect([next.state.pendingDraw, next.state.pendingType]).toEqual([5, 'ace']);
  for (const [seat, id, total] of [[2, 'AH', 10], [3, 'AD', 15], [0, 'AC', 20]]) {
    next = await S.bot(page);
    expect([next.state.pendingDraw, next.state.currentPlayer, S.R.topCard(next.state).id]).toEqual([total, seat, id]);
  }
  await expect(page.getByText('Take 20 cards', { exact: true })).toBeVisible();
  const taken = await S.action(page, 'Take 20');
  expect(taken.state.players[0].hand).toHaveLength(21);
  expect(taken.state.drawPile).toHaveLength(initial.state.drawPile.length - 20);
  expect([taken.state.pendingDraw, taken.state.pendingType, taken.state.currentPlayer]).toEqual([0, null, 1]);
  await S.visibleState(page, taken.state);
});
for (const kind of ['two', 'ace', 'skip']) {
  test(`pending ${kind} rejects unrelated specials in UI and the real reducer`, async ({ page }) => {
    const hands = kind === 'two' ? [['2D', 'AS', 'JC', '7H', '8H', '9C'], ['3D', '4D']] :
      kind === 'ace' ? [['AH', '2C', 'JC', '7H', '8D', '9S'], ['3D', '4D']] : [['8D', '2C', 'AS', 'JC', '7H', '9S'], ['3D', '4D']];
    const initial = await S.load(page, { hands, top: kind === 'two' ? '2C' : kind === 'ace' ? 'AS' : '8C',
      effects: { pendingDraw: kind === 'two' ? 4 : kind === 'ace' ? 5 : 0, pendingType: kind === 'skip' ? null : kind, pendingSkip: kind === 'skip' } });
    for (const id of hands[0].slice(1).filter((id) => id !== '7H')) {
      await S.tap(page, S.card(id), true);
      await page.clock.runFor(300);
      await expect(S.cardButton(page, S.card(id))).not.toHaveAttribute('aria-label', /selected/);
      await expect(page.getByText(/doesn.t fit/)).toBeVisible();
      await expect(S.button(page, 'Play')).toBeDisabled();
      expect((await S.read(page)).state).toEqual(initial.state);
      const before = await S.read(page);
      await page.evaluate((cardId) => window.__CARD502_TEST__.dispatch({ type: 'PLAY_CARD', cardId, chosenSuit: 'hearts' }), id);
      const rejected = await S.changed(page, before.version);
      expect(rejected.state.lastEvent).toEqual({ type: 'INVALID', reason: 'ILLEGAL_CARD' });
      expect({ ...rejected.state, lastEvent: initial.state.lastEvent }).toEqual(initial.state);
      // Restore only the recorded event expectation for the next UI tap; core game fields stay identical.
      initial.state.lastEvent = rejected.state.lastEvent;
    }
    if (kind === 'skip') {
      await page.evaluate(() => window.__CARD502_TEST__.dispatch({ type: 'DRAW' }));
      await expect.poll(async () => (await S.read(page)).state.lastEvent.reason).toBe('SKIP_PENDING');
      expect((await S.read(page)).state.players).toEqual(initial.state.players);
    }
  });
}
test('8 is countered by the bot and by the human; the next player without an 8 is skipped', async ({ page }) => {
  await S.load(page, { hands: [['8S', '8C', '5C'], ['8H', '4D']] });
  let next = await S.play(page, '8S');
  expect([next.state.pendingSkip, next.state.currentPlayer]).toEqual([true, 1]);
  next = await S.bot(page);
  expect([next.state.pendingSkip, next.state.currentPlayer, S.R.topCard(next.state).id]).toEqual([true, 0, '8H']);
  next = await S.play(page, '8C');
  expect([next.state.pendingSkip, next.state.currentPlayer, next.state.lastEvent.skippedId]).toEqual([false, 0, 'p1']);
  const version = next.version;
  await page.clock.runFor(1000);
  expect((await S.read(page)).version).toBe(version);
});
test('accepting an 8 skip costs a turn, not cards', async ({ page }) => {
  const initial = await S.load(page, { hands: [['8D', '6H'], ['9C', '4S']], top: '8C', effects: { pendingSkip: true } });
  const next = await S.action(page, 'Accept skip');
  expect(next.state.players).toEqual(initial.state.players);
  expect(next.state.drawPile).toEqual(initial.state.drawPile);
  expect([next.state.currentPlayer, next.state.pendingSkip, next.state.lastEvent.type]).toEqual([1, false, 'SKIP']);
});
test('8 skips eliminated seats and a bot with no 8; old invalid feedback must clear on the same human turn', async ({ page }) => {
  await S.load(page, { hands: [['8S', '6S', '3D', '4C'], [], ['5H', '9D']], scores: [0, 510, 0], eliminated: [1] });
  await S.tap(page, S.card('3D'), true);
  await page.clock.runFor(300);
  await expect(page.getByText(/doesn.t fit/)).toBeVisible();
  const next = await S.play(page, '8S');
  expect([next.state.currentPlayer, next.state.lastEvent.skippedId]).toEqual([0, 'p2']);
  await expect(page.getByText(`Match ${S.symbols.spades} or 8 \u00b7 or draw`, { exact: true })).toBeVisible();
  await page.clock.runFor(900);
  expect((await S.read(page)).version).toBe(next.version);
});
for (const suit of ['spades', 'hearts', 'diamonds', 'clubs']) {
  test(`Jack is wild and calls ${suit} only after explicit suit selection`, async ({ page }) => {
    const initial = await S.load(page, { hands: [['JC', '6H', '4C'], ['3D', '5D']], top: '9S' });
    const next = await S.play(page, 'JC', suit);
    expect([next.state.chosenSuit, S.R.activeSuit(next.state), next.state.currentPlayer]).toEqual([suit, suit, 1]);
    expect(next.state.players[0].hand).toHaveLength(initial.state.players[0].hand.length - 1);
    await expect(page.getByText(`Suit called \u00b7 follow ${S.symbols[suit]}`, { exact: true })).toBeVisible();
    await expect(S.button(page, `Call ${suit[0].toUpperCase() + suit.slice(1)}`)).toHaveCount(0);
    expect(next.state.chosenRank).toBeNull();
  });
}
test('Jack cancel and invalid or ambiguous demands cannot bypass selection; rapid call plays once', async ({ page }) => {
  const initial = await S.load(page, { hands: [['JC', '6H', '4C'], ['3D', '5D']] }, false);
  for (const action of [{ type: 'PLAY_CARD', cardId: 'JC' }, { type: 'PLAY_CARD', cardId: 'JC', chosenSuit: 'rank' }, { type: 'PLAY_CARD', cardId: 'JC', chosenSuit: 'hearts', chosenRank: 'A' }]) {
    const before = await S.read(page);
    await page.evaluate((value) => window.__CARD502_TEST__.dispatch(value), action);
    const rejected = await S.changed(page, before.version);
    expect(rejected.state.lastEvent.reason).toBe('JACK_NEEDS_DEMAND');
    expect(rejected.state.players).toEqual(initial.state.players);
  }
  const before = await S.openJackLive(page);
  await S.button(page, 'Keep my Jack').click();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
  expect(await S.read(page)).toEqual(before);
  await S.openJackLive(page);
  const call = S.button(page, 'Call Hearts');
  await call.dblclick({ delay: 0 });
  const next = await S.changed(page, before.version);
  expect(next.version).toBe(before.version + 1);
  expect(next.state.discardPile.filter((c) => c.id === 'JC')).toHaveLength(1);
  expect(next.state.chosenSuit).toBe('hearts');
});
test('bot follows a called suit and clears the fulfilled demand', async ({ page }) => {
  await S.load(page, { hands: [['JC', '6S'], ['5H', '4D']] });
  await S.play(page, 'JC', 'hearts');
  const next = await S.bot(page);
  expect(S.R.topCard(next.state).id).toBe('5H');
  expect(next.state.chosenSuit).toBeNull();
  expect(next.state.currentPlayer).toBe(0);
});
test('bot Jack names a suit without inventing a rank demand', async ({ page }) => {
  await S.load(page, { hands: [['6S', '3H'], ['JC', '4H', '5H', '6D']] });
  await S.play(page, '6S');
  const next = await S.bot(page);
  expect([S.R.topCard(next.state).id, next.state.chosenSuit, next.state.currentPlayer]).toEqual(['JC', 'hearts', 0]);
  expect(next.state.chosenRank).toBeNull();
});
const terminalCases = [
  { id: '2S', top: '9S', penalty: 2, recipient: ['2D', '6H'], score: 460 },
  { id: 'AS', top: '9S', penalty: 5, recipient: ['AH', '6H'], score: 499 },
  { id: '2S', top: '2H', penalty: 6, recipient: ['2D', '6H'], score: 450, effects: { pendingDraw: 4, pendingType: 'two' } },
  { id: 'AH', top: 'AS', penalty: 10, recipient: ['AD', '6H'], score: 499, effects: { pendingDraw: 5, pendingType: 'ace' } },
  { id: '8S', top: '9S', penalty: 0, recipient: ['8H', '6H'], score: 0 },
  { id: 'JC', top: '9S', penalty: 0, recipient: ['3D', '6H'], score: 0 },
  { id: '7H', top: '9S', penalty: 0, recipient: ['3D', '6H'], score: 0 },
];
for (const spec of terminalCases) {
  test(`last ${spec.id}${spec.effects ? ' counter' : ''} ends round and resolves ${spec.penalty} cards before scoring`, async ({ page }) => {
    const drawn = ['3D', '4D', '5D', '7D', '9D', '10D', '3C', '4C', '5C', '6C'].slice(0, spec.penalty);
    const initial = await S.load(page, { hands: [[spec.id], spec.recipient], top: spec.top, scores: [0, spec.score], drawTop: drawn, effects: spec.effects });
    const next = await S.play(page, spec.id, 'clubs');
    expect(next.state.phase).toBe(spec.penalty ? 'gameOver' : 'roundOver');
    expect(next.state.roundResult.winnerId).toBe('p0');
    expect(next.state.roundResult.reason).toBe(spec.id === '7H' ? 'SEVEN_OF_HEARTS' : 'EMPTY_HAND');
    expect(next.state.players[0].hand).toEqual([]);
    expect(next.state.players[1].hand.map((c) => c.id)).toEqual([...spec.recipient, ...drawn]);
    const points = handPoints(next.state.players[1].hand);
    expect(next.state.roundResult.points).toEqual({ p0: 0, p1: points });
    expect(next.state.players[1].score).toBe(spec.score + points);
    await expect(page.getByText(`Nova: ${spec.score + points} points / ${spec.recipient.length + spec.penalty} cards${spec.penalty ? ' / OUT' : ''}`, { exact: true })).toBeVisible();
    expect(next.state.drawPile.length).toBe(initial.state.drawPile.length - spec.penalty);
    expect([next.state.pendingDraw, next.state.pendingType, next.state.pendingSkip, next.state.chosenSuit]).toEqual([0, null, false, null]);
    await expect(page.getByText('QA Player wins the ' + (spec.penalty ? 'game!' : 'round!'), { exact: true })).toBeVisible();
    await expect(S.button(page, 'Next Round')).toHaveCount(spec.penalty ? 0 : 1);
    const version = next.version;
    await page.clock.runFor(1100);
    expect((await S.read(page)).version).toBe(version);
  });
}
test('7H ends instantly, scores every leftover, protects its winner above 502 and eliminates another seat', async ({ page }) => {
  await S.load(page, { hands: [['7H', 'AS', '2C'], ['KH', '3D'], ['8C', '5H']], top: '9D', scores: [480, 0, 490] });
  const next = await S.play(page, '7H');
  expect(next.state.phase).toBe('roundOver');
  expect(next.state.roundResult).toMatchObject({ winnerId: 'p0', reason: 'SEVEN_OF_HEARTS', points: { p0: 130, p1: 15, p2: 35 }, eliminatedIds: ['p2'] });
  expect(next.state.players.map((p) => [p.score, p.eliminated])).toEqual([[610, false], [15, false], [525, true]]);
  for (const summary of ['QA Player: 610 points / 2 cards', 'Nova: 15 points / 2 cards', 'Blitz: 525 points / 2 cards / OUT']) await expect(page.getByText(summary, { exact: true })).toBeVisible();
  await expect(page.getByText('QA Player wins the round!', { exact: true })).toBeVisible();
  const started = await S.action(page, 'Next Round');
  expect(started.state.round).toBe(2);
  expect(started.state.players.map((p) => p.hand.length)).toEqual([7, 7, 0]);
  expect(started.state.players[0].score).toBe(610);
  expect(started.state.roundStarter).toBe(1); // Retain fewest-points convention; source's winner claim is ambiguous.
  expect(started.state.roundResult).toBeNull();
});
test('bot uses 7H as its only legal finish; prior high-score loser has no inherited protection', async ({ page }) => {
  await S.load(page, { hands: [['9C', 'KH'], ['7H', '3D', '4D']], top: '9S', scores: [610, 499] });
  await S.play(page, '9C');
  const next = await S.bot(page);
  expect(next.state.phase).toBe('gameOver');
  expect(next.state.roundResult).toMatchObject({ winnerId: 'p1', points: { p0: 10, p1: 10 }, eliminatedIds: ['p0'] });
  expect(next.state.players.map((p) => [p.score, p.eliminated])).toEqual([[620, true], [509, false]]);
  expect(next.state.winnerId).toBe('p1');
  await expect(page.getByText('Nova wins the game!', { exact: true })).toBeVisible();
});
test('restart clears a pending stacked penalty', async ({ page }) => {
  await S.load(page, { hands: [['2D', 'JC', '6H'], ['2S', '4D']], top: '2H', effects: { pendingDraw: 4, pendingType: 'two' } });
  await S.restart(page);
});
test('restart clears a cancelled Jack interaction', async ({ page }) => {
  await S.load(page, { hands: [['JC', '6H'], ['3D', '4D']] }, false);
  await S.openJackLive(page);
  await S.button(page, 'Keep my Jack').click();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
  await S.button(page, 'Game menu').click();
  await S.button(page, 'Restart game').click();
  const before = await S.read(page);
  await S.button(page, 'Restart').click();
  const next = await S.changed(page, before.version);
  expect(next.state.phase).toBe('playing');
  expect(next.state.players.every((p) => p.hand.length === 7 && p.score === 0)).toBe(true);
  expect(next.state.chosenSuit).toBeNull();
  await expect(S.button(page, 'Play')).toBeDisabled();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
});
for (const [id, penalty] of [['2S', 2], ['AS', 5]]) {
  test(`bot without a counter draws ${penalty} for ${id}, despite holding Jack and 7H`, async ({ page }) => {
    const drawn = id === '2S' ? ['2H', '4C'] : ['AH', '4C', '5C', '6D', '9D'];
    const initial = await S.load(page, { hands: [[id, '6C'], ['3D', 'JC', '7H', '8H']], drawTop: drawn });
    await S.play(page, id);
    const next = await S.bot(page);
    expect(next.state.lastEvent).toMatchObject({ type: 'PENALTY_DRAW', playerId: 'p1', count: penalty });
    expect(next.state.players[1].hand).toHaveLength(4 + penalty);
    expect(next.state.players[1].hand.slice(-penalty).map((c) => c.id)).toEqual(drawn); // Drawn counters stay in hand, not auto-played.
    expect(next.state.drawPile.length).toBe(initial.state.drawPile.length - penalty);
    expect([next.state.pendingDraw, next.state.currentPlayer, S.R.topCard(next.state).id]).toEqual([0, 0, id]);
    await S.visibleState(page, next.state);
  });
}
for (const [id, human, penalty] of [['2H', '2S', 4], ['AS', '6S', 5]]) {
  test(`bot goes out on final ${id}; mandatory draw happens before the round announcement`, async ({ page }) => {
    const last = id === 'AS' ? 'AH' : '6C';
    await S.load(page, { hands: [[human, last], [id]], drawTop: ['3D', '4D', '5D', '7D', '9D'].slice(0, penalty) });
    await S.play(page, human);
    const next = await S.bot(page);
    expect(next.state.phase).toBe('roundOver');
    expect(next.state.roundResult.winnerId).toBe('p1');
    expect(next.state.players[1].hand).toEqual([]);
    expect(next.state.players[0].hand).toHaveLength(1 + penalty);
    expect(next.state.roundResult.points.p0).toBe(handPoints(next.state.players[0].hand));
    expect(next.state.roundResult.points.p1).toBe(0);
    await expect(page.getByText('Nova wins the round!', { exact: true })).toBeVisible();
  });
}
test('rapid repeated 2 submission applies one penalty and one bot draw', async ({ page }) => {
  const initial = await S.load(page, { hands: [['2S', '2H', '5C'], ['4D', '6D']] });
  await S.tap(page, S.card('2S'), true);
  await page.clock.runFor(32);
  const box = await S.playButton(page, S.card('2S')).boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 0 });
  const next = await S.changed(page, initial.version);
  expect(next.version).toBe(initial.version + 1);
  expect(next.state.pendingDraw).toBe(2);
  expect(next.state.players[0].hand.map((c) => c.id)).toEqual(['2H', '5C']);
  await page.evaluate((version) => window.__CARD502_TEST__.dispatch({ type: 'PLAY_CARD', cardId: '2S' }, version), initial.version);
  expect(await S.read(page)).toEqual(next);
  const taken = await S.bot(page);
  expect(taken.state.players[1].hand).toHaveLength(4);
  expect(taken.state.pendingDraw).toBe(0);
  expect(taken.state.discardPile.filter((c) => c.id === '2S')).toHaveLength(1);
});


test('a Jack can replace another Jack suit demand with a new chosen suit', async ({ page }) => {
  await S.load(page, { hands: [['JC', '6D'], ['4C', '5C']], top: 'JS', effects: { chosenSuit: 'hearts' } });
  const next = await S.play(page, 'JC', 'spades');
  expect([S.R.topCard(next.state).id, next.state.chosenSuit, next.state.currentPlayer]).toEqual(['JC', 'spades', 1]);
});
test('7H answers a Jack suit demand even when its suit does not match', async ({ page }) => {
  await S.load(page, { hands: [['7H', '3D'], ['4C', '6D']], top: 'JC', effects: { chosenSuit: 'clubs' } });
  const next = await S.play(page, '7H');
  expect(next.state.phase).toBe('roundOver');
  expect(next.state.roundResult).toMatchObject({ winnerId: 'p0', reason: 'SEVEN_OF_HEARTS', points: { p0: 5, p1: 10 } });
  expect(next.state.chosenSuit).toBeNull();
  await expect(page.getByText('QA Player wins the round!', { exact: true })).toBeVisible();
});
test('an ordinary Ace has no independent draw attack', async ({ page }) => {
  await S.load(page, { hands: [['AH', '6C'], ['3D', '4D']], top: '9H' });
  const next = await S.play(page, 'AH');
  expect([next.state.pendingDraw, next.state.pendingType, next.state.currentPlayer]).toEqual([0, null, 1]);
  expect(next.state.phase).toBe('playing');
});

test('Jack picker offers four suits and all thirteen values; rank demand persists through a draw and clears on fulfillment', async ({ page }) => {
  await S.load(page, { hands: [['JC', '5S'], ['4D', '6D']], drawTop: ['3C'] }, false);
  await S.openJackLive(page);
  await expect(page.getByRole('button', { name: /^Call value / })).toHaveCount(13);
  for (const suit of ['Spades', 'Hearts', 'Diamonds', 'Clubs']) await expect(S.button(page, `Call ${suit}`)).toBeVisible();
  await expect(S.button(page, 'Call value K')).toHaveCount(1);
  await S.button(page, 'Keep my Jack').click();
  await S.playButton(page, S.card('JC')).click();
  await S.button(page, 'Call value 5').click();
  await expect.poll(async () => (await S.read(page)).state.chosenRank).toBe('5');
  const called = await S.read(page);
  expect([called.state.chosenSuit, called.state.chosenRank]).toEqual([null, '5']);
  await expect(page.getByText('Value called · follow 5', { exact: true })).toBeVisible();
  await expect.poll(async () => (await S.read(page)).state.currentPlayer).toBe(0);
  const drawn = await S.read(page);
  expect(drawn.state.players[1].hand.map((c) => c.id)).toEqual(['4D', '6D', '3C']);
  expect(drawn.state.chosenRank).toBe('5');
  await S.tap(page, S.card('5S'));
  await S.playButton(page, S.card('5S')).click();
  await expect.poll(async () => (await S.read(page)).state.phase).toBe('roundOver');
  const fulfilled = await S.read(page);
  expect([fulfilled.state.chosenSuit, fulfilled.state.chosenRank]).toEqual([null, null]);
});

for (const kind of ['two', 'ace', 'skip']) test(`7H ends a pending ${kind} through the real UI`, async ({ page }) => {
  const before = await S.load(page, { hands: [['7H', '3D'], ['4C', '6D']], top: kind === 'skip' ? '8C' : kind === 'ace' ? 'AS' : '2C',
    effects: { pendingDraw: kind === 'skip' ? 0 : kind === 'ace' ? 15 : 8, pendingType: kind === 'skip' ? null : kind, pendingSkip: kind === 'skip' } });
  await expect(S.cardButton(page, S.card('7H'))).toHaveAttribute('aria-label', /playable/);
  const ended = await S.play(page, '7H');
  expect(ended.state.phase).toBe('roundOver');
  expect(ended.state.roundResult).toMatchObject({ reason: 'SEVEN_OF_HEARTS', winnerId: 'p0', points: { p0: 5, p1: 10 } });
  expect(ended.state.players[1].hand).toEqual(before.state.players[1].hand);
  expect([ended.state.pendingDraw, ended.state.pendingType, ended.state.pendingSkip, ended.state.chosenSuit, ended.state.chosenRank]).toEqual([0, null, false, null, null]);
  await expect(S.button(page, 'Next Round')).toBeVisible();
});
