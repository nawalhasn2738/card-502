const { test, expect } = require('../fixtures/test');
const { handPoints, cardPoints } = require('../../../src/logic/scoring');
const H = require('../helpers/gameplay');

test.afterEach(async ({ page, diagnostics }, info) => {
  if (await page.evaluate(() => !!window.__CARD502_TEST__)) {
    const states = await H.history(page);
    await info.attach('committed-game-states', { body: JSON.stringify(states, null, 2), contentType: 'application/json' });
    states.filter(Boolean).forEach(H.integrity);
  }
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});
for (const count of [2, 3, 6]) {
  test(`initial ${count}-player deal conserves 52 cards and gives everyone seven`, async ({ page }) => {
    const { state } = await H.start(page, 42, count);
    expect(state.players).toHaveLength(count);
    expect(state.players[0].name).toBe('QA Player');
    expect(state.players.slice(1).map((p) => p.name)).toEqual(['Nova', 'Blitz', 'Echo', 'Pixel', 'Atlas'].slice(0, count - 1));
    expect(state.players.map((p) => p.hand.length)).toEqual(Array(count).fill(7));
    expect(state.drawPile).toHaveLength(51 - count * 7);
    expect(state.discardPile).toHaveLength(1);
    expect(state.currentPlayer).toBe(0);
    await H.visibleState(page, state);
    await expect(page.getByText('YOUR TURN', { exact: true })).toBeVisible();
    await expect(page.getByText('PILE', { exact: true }).locator('..').locator('..')).toContainText(H.R.topCard(state).rank);
  });
}
const selection = H.scenario((s) => {
  const cards = H.R.getPlayableCards(s, 0).filter(H.ordinary);
  return cards.length >= 2 && s.players[0].hand.some((c) => !H.R.isLegalPlay(s, c)) && cards;
});
test('selection highlights, switches and stays selected on a second tap without playing', async ({ page }) => {
  const initial = await H.start(page, selection.seed);
  const [a, b] = selection.value;
  await H.tap(page, a);
  await expect(H.cardButton(page, a)).toHaveAttribute('aria-label', `${H.fullName(a)}, playable, selected`);
  await expect(H.playButton(page, a)).toBeEnabled();
  // Verify the actual highlight border, not only an accessibility suffix.
  await expect.poll(() => H.cardButton(page, a).evaluate((el) => Array.from(el.querySelectorAll('*')).some((node) => getComputedStyle(node).borderTopWidth === '3px'))).toBe(true);
  await H.tap(page, b);
  await expect(H.cardButton(page, a)).not.toHaveAttribute('aria-label', /selected/);
  await expect(H.cardButton(page, b)).toHaveAttribute('aria-label', /selected/);
  await H.tap(page, b);
  await expect(H.playButton(page, b)).toBeEnabled();
  expect(await H.read(page)).toEqual(initial);
  await H.visibleState(page, initial.state);
});
test('unplayable card gives feedback without selection, discard or turn changes', async ({ page }) => {
  const initial = await H.start(page, selection.seed);
  const card = initial.state.players[0].hand.find((c) => !H.R.isLegalPlay(initial.state, c));
  await H.tap(page, card);
  await expect(page.getByText(/doesn.t fit/)).toBeVisible();
  await expect(H.cardButton(page, card)).not.toHaveAttribute('aria-label', /selected/);
  await expect(H.button(page, 'Play')).toBeDisabled();
  expect(await H.read(page)).toEqual(initial);
  await H.visibleState(page, initial.state);
});
for (const match of ['suit', 'rank']) {
  test(`ordinary ${match}-matching play updates hand, pile, points and turn`, async ({ page }) => {
    const fixture = H.scenario((s) => s.players[0].hand.find((c) => H.ordinary(c) &&
      (match === 'suit' ? c.suit === H.R.topCard(s).suit && c.rank !== H.R.topCard(s).rank : c.rank === H.R.topCard(s).rank && c.suit !== H.R.topCard(s).suit)));
    const initial = await H.start(page, fixture.seed);
    const card = fixture.value;
    await H.tap(page, card);
    await expect(H.playButton(page, card)).toBeEnabled();
    await H.freeze(page);
    await H.clickFrozen(page, H.playButton(page, card));
    const { state } = await H.changed(page, initial.version);
    expect(state.players[0].hand).toHaveLength(6);
    expect(H.R.topCard(state)).toEqual(card);
    expect(state.discardPile).toHaveLength(2);
    expect(state.currentPlayer).toBe(1);
    expect(handPoints(state.players[0].hand)).toBe(handPoints(initial.state.players[0].hand) - cardPoints(card));
    await H.visibleState(page, state);
    await expect(H.button(page, 'Play')).toBeDisabled();
    await expect(page.getByText('YOUR TURN', { exact: true })).toHaveCount(0);
    await expect(page.getByText('PILE', { exact: true }).locator('..').locator('..')).toContainText(card.rank);
    await expect(page.getByText(`Match ${H.symbols[card.suit]} or ${card.rank}`, { exact: true })).toBeVisible();
  });
}
for (const playable of [false, true]) {
  test(`drawing with ${playable ? 'a playable card' : 'no playable cards'} adds one, ends turn and never auto-plays`, async ({ page }) => {
    const fixture = H.scenario((s) => (H.R.getPlayableCards(s, 0).length > 0) === playable);
    const initial = await H.start(page, fixture.seed);
    await H.freeze(page);
    const draw = playable ? H.button(page, 'Draw') : page.getByRole('button', { name: 'Draw a card', exact: true }).last();
    await H.clickFrozen(page, draw);
    const { state } = await H.changed(page, initial.version);
    expect(state.players[0].hand).toEqual([...initial.state.players[0].hand, initial.state.drawPile.at(-1)]);
    expect(state.drawPile).toHaveLength(initial.state.drawPile.length - 1);
    expect(state.discardPile).toEqual(initial.state.discardPile);
    expect(state.currentPlayer).toBe(1);
    expect(handPoints(state.players[0].hand)).toBe(handPoints(initial.state.players[0].hand) + cardPoints(initial.state.drawPile.at(-1)));
    await H.visibleState(page, state);
    await expect(page.getByText('YOUR TURN', { exact: true })).toHaveCount(0);
  });
}
for (const action of ['PLAY_CARD', 'DRAW']) {
  test(`bot automatically ${action === 'DRAW' ? 'draws when stuck' : 'plays a legal ordinary card'} and returns the turn`, async ({ page }) => {
    const fixture = H.scenario((s) => {
      const after = H.E.drawCard(s);
      const move = H.chooseBotMove(after);
      return move.type === action && (action === 'DRAW' ? H.R.getPlayableCards(after, 1).length === 0 : H.botOrdinary(after));
    });
    const initial = await H.start(page, fixture.seed);
    await H.freeze(page);
    await H.clickFrozen(page, H.button(page, H.R.getPlayableCards(initial.state, 0).length ? 'Draw' : 'Draw a card').last());
    const afterHuman = await H.changed(page, initial.version);
    expect(afterHuman.state.currentPlayer).toBe(1);
    await expect(page.getByText(/Nova is thinking/)).toBeVisible();
    await page.clock.runFor(899);
    expect((await H.read(page)).version).toBe(afterHuman.version);
    await page.clock.runFor(1);
    const afterBot = await H.changed(page, afterHuman.version);
    const expectedMove = H.chooseBotMove(afterHuman.state);
    const expected = action === 'DRAW' ? H.E.drawCard(afterHuman.state) : H.E.playCard(afterHuman.state, expectedMove);
    expect(afterBot.state).toEqual(expected);
    expect(afterBot.state.currentPlayer).toBe(0);
    await page.clock.runFor(400); // Finish the newly mounted YOUR TURN entrance.
    await H.visibleState(page, afterBot.state);
    await expect(page.getByText('YOUR TURN', { exact: true })).toBeVisible();
    await page.clock.runFor(1000);
    expect((await H.read(page)).version).toBe(afterBot.version);
  });
}
test('rapid duplicate actions, out-of-turn taps and stale API actions cannot consume bot turns', async ({ page }) => {
  const fixture = H.scenario((s) => H.botOrdinary(H.E.drawCard(s)) && H.R.getPlayableCards(s, 0).some(H.ordinary));
  const initial = await H.start(page, fixture.seed);
  const card = H.R.getPlayableCards(initial.state, 0).find(H.ordinary);
  await H.freeze(page);
  const draw = H.button(page, 'Draw');
  await H.clickFrozen(page, draw);
  const afterHuman = await H.changed(page, initial.version);
  // Second real pointer activation of a disabled control cannot draw again.
  const box = await draw.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.clock.runFor(250); // Advance the new-card deal animation, below the bot deadline.
  await H.tap(page, card, true);
  await page.clock.runFor(32); // Deliver the gesture callback on real virtual animation frames.
  await expect(page.getByText(/Wait for Nova/)).toBeAttached();
  await page.clock.runFor(250);
  await expect(page.getByText(/Wait for Nova/)).toBeVisible();
  await expect(H.button(page, 'Play')).toBeDisabled();
  await page.evaluate(({ version, id }) => {
    window.__CARD502_TEST__.dispatch({ type: 'PLAY_CARD', cardId: id }, version);
    window.__CARD502_TEST__.dispatch({ type: 'DRAW' }, version);
  }, { version: initial.version, id: card.id });
  expect(await H.read(page)).toEqual(afterHuman);
  await page.clock.runFor(900);
  const afterBot = await H.changed(page, afterHuman.version);
  expect(afterBot.version).toBe(afterHuman.version + 1);
  const top = H.R.topCard(afterBot.state);
  await page.clock.runFor(400); // Reveal the new hint, still before the old feedback expiry.
  await expect(page.getByText(`Match ${H.symbols[top.suit]} or ${top.rank} \u00b7 or draw`, { exact: true })).toBeVisible();
  await page.clock.runFor(1000);
  expect(await H.read(page)).toEqual(afterBot);
});
test('rapid Play cannot play a card twice and restart clears prior selection and state', async ({ page }) => {
  const fixture = H.scenario((s) => s.players[0].hand.find((c) => H.ordinary(c) && H.R.isLegalPlay(s, c)));
  const initial = await H.start(page, fixture.seed);
  const card = fixture.value;
  await H.tap(page, card);
  await H.freeze(page);
  const play = H.playButton(page, card);
  const box = await play.boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 0 });
  const after = await H.changed(page, initial.version);
  expect(after.state.players[0].hand).toHaveLength(6);
  expect(after.state.discardPile.filter((c) => c.id === card.id)).toHaveLength(1);
  await page.clock.resume();
  await H.button(page, 'Game menu').click();
  await H.button(page, 'Restart game').click();
  await H.button(page, 'Restart').click();
  const restarted = await H.changed(page, after.version);
  expect(restarted.state.round).toBe(1);
  expect(restarted.state.players.map((p) => p.hand.length)).toEqual([7, 7]);
  expect(restarted.state.players.map((p) => p.score)).toEqual([0, 0]);
  expect(restarted.state.roundResult).toBeNull();
  expect(restarted.state.pendingDraw).toBe(0);
  expect(restarted.state.chosenSuit).toBeNull();
  await expect(H.button(page, 'Play')).toBeDisabled();
  await page.clock.runFor(1500);
  expect(await H.read(page)).toEqual(restarted);
  await H.visibleState(page, restarted.state);
});


test('restart during an unchanged human turn clears the previous selected card', async ({ page }) => {
  const fixture = H.scenario((s) => s.players[0].hand.find((c) => H.ordinary(c) && H.R.isLegalPlay(s, c)));
  const initial = await H.start(page, fixture.seed);
  const card = fixture.value;
  await H.tap(page, card);
  await expect(H.playButton(page, card)).toBeEnabled();
  await H.button(page, 'Game menu').click();
  await H.button(page, 'Restart game').click();
  await H.button(page, 'Restart').click();
  const restarted = await H.changed(page, initial.version);
  expect(restarted.state.currentPlayer).toBe(0);
  expect(restarted.state.players[0].hand).toHaveLength(7);
  await expect(H.button(page, 'Play')).toBeDisabled();
  await expect(page.getByRole('button', { name: / of .*selected/ })).toHaveCount(0);
  await H.visibleState(page, restarted.state);
});
