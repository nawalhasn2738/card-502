const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');

async function playHumanCard(page, state, action) {
  const before = await S.read(page);
  const card = state.players[state.currentPlayer].hand.find((c) => c.id === action.cardId);
  // Use the app's keyboard accessibility action for overlapping hand cards.
  // Pointer hit-testing is covered separately by round-controls and gameplay.
  await S.cardButton(page, card).focus();
  await page.keyboard.press('Enter');
  await page.clock.runFor(32);
  await S.clickFrozen(page, S.playButton(page, card));
  if (card.rank === 'J') {
    await page.clock.resume();
    const option = S.button(page, `Call ${action.chosenSuit[0].toUpperCase()}${action.chosenSuit.slice(1)}`);
    await option.click({ trial: true });
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000));
    await S.clickFrozen(page, option);
  }
  const after = await S.changed(page, before.version);
  await page.clock.runFor(250);
  return after;
}

test('real setup completes four rounds through Results, with fresh deals, bot and human turns, and final replay', async ({ page, diagnostics }, info) => {
  test.setTimeout(240000);
  // Only seed the existing shuffle: no fixture, score replacement or reducer dispatch.
  await S.start(page, 327, 3);
  await S.freeze(page);
  const rounds = [];
  const moves = [];
  let humanRoundTwo = false;
  let botRoundTwo = false;
  let specialLater = false;
  for (let step = 0; step < 200; step++) {
    const before = await S.read(page);
    const state = before.state;
    S.integrity(state);
    if (state.phase === 'gameOver') {
      expect(state.players.filter((p) => !p.eliminated)).toHaveLength(1);
      expect(state.players.find((p) => !p.eliminated).id).toBe(state.winnerId);
      await page.clock.resume();
      await S.button(page, 'Game Over - final standings').click();
      await expect(page).toHaveURL(/\/game-over$/);
      await expect(page.getByText('You win!', { exact: true })).toBeVisible();
      expect(state.round).toBe(4);
      expect(state.players.map((p) => p.score)).toEqual([40, 520, 520]);
      await S.button(page, 'Play again').click();
      await expect(page).toHaveURL(/\/game$/);
      const replay = (await S.read(page)).state;
      expect(replay.round).toBe(1);
      expect(replay.players.every((p) => p.score === 0 && !p.eliminated && p.hand.length === 7)).toBe(true);
      break;
    }
    if (state.phase === 'roundOver') {
      expect(state.winnerId).toBeNull();
      expect(state.players.filter((p) => !p.eliminated).length).toBeGreaterThan(1);
      await page.clock.resume();
      const results = S.button(page, 'See round results');
      await expect(results).toBeVisible();
      await results.click();
      await expect(page).toHaveURL(/\/results$/);
      const next = S.button(page, 'Next Round');
      await next.click({ trial: true });
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000));
      await S.clickFrozen(page, next);
      const after = await S.changed(page, before.version);
      await expect(page).toHaveURL(/\/game$/);
      expect(after.version).toBe(before.version + 1);
      const fresh = after.state;
      expect([fresh.round, fresh.phase, fresh.roundResult, fresh.winnerId]).toEqual([state.round + 1, 'playing', null, null]);
      expect(fresh.players.map((p) => [p.score, p.eliminated])).toEqual(state.players.map((p) => [p.score, p.eliminated]));
      expect(fresh.players.map((p) => p.hand.length)).toEqual(fresh.players.map((p) => p.eliminated ? 0 : 7));
      expect(fresh.players.some((p, i) => JSON.stringify(p.hand) !== JSON.stringify(state.players[i].hand))).toBe(true);
      expect(fresh.discardPile).toHaveLength(1);
      expect(fresh.drawPile).toHaveLength(51 - 7 * fresh.players.filter((p) => !p.eliminated).length);
      expect(S.R.isOpeningCard(fresh.discardPile[0])).toBe(true);
      const starter = state.players.filter((p) => !p.eliminated).reduce((a, b) => state.roundResult.points[b.id] < state.roundResult.points[a.id] ? b : a);
      expect(fresh.players[fresh.currentPlayer].id).toBe(starter.id);
      expect(fresh.roundStarter).toBe(fresh.currentPlayer);
      expect([fresh.pendingDraw, fresh.pendingType, fresh.pendingSkip, fresh.chosenSuit]).toEqual([0, null, false, null]);
      rounds.push({ round: fresh.round, scores: fresh.players.map((p) => p.score), starter: starter.id });
      await page.clock.runFor(600);
      continue;
    }
    const action = S.chooseBotMove(state);
    let after;
    if (state.players[state.currentPlayer].isBot) {
      after = await S.bot(page);
      if (state.round === 2) botRoundTwo = true;
    } else {
      // Bots may have changed hand positions or a suit sheet immediately
      // before this turn. Settle those animations while no bot is scheduled.
      await page.clock.runFor(600);
      if (action.type === 'PLAY_CARD') after = await playHumanCard(page, state, action);
      else after = await S.action(page, action.type === 'PASS' ? 'Accept skip' : state.pendingDraw ? `Take ${state.pendingDraw}` : S.R.getPlayableCards(state, state.currentPlayer).length ? 'Draw' : 'Draw a card');
      if (state.round === 2) humanRoundTwo = true;
    }
    if (state.round > 1 && action.type === 'PLAY_CARD' && S.R.isSpecial(state.players[state.currentPlayer].hand.find((c) => c.id === action.cardId))) specialLater = true;
    expect(after.version).toBe(before.version + 1);
    expect(after.state.lastEvent.type).not.toBe('INVALID');
    moves.push({ round: state.round, player: state.currentPlayer, action, event: after.state.lastEvent });
    await page.clock.runFor(150);
  }
  await info.attach('full-lifecycle', { body: JSON.stringify({ rounds, moves }, null, 2), contentType: 'application/json' });
  expect(rounds.map((r) => r.round)).toEqual([2, 3, 4]);
  expect(humanRoundTwo).toBe(true);
  expect(botRoundTwo).toBe(true);
  expect(specialLater).toBe(true);
  const states = await S.history(page);
  expect(states.filter((s) => s?.phase === 'gameOver')).toHaveLength(1);
  expect(states.filter((s) => s?.lastEvent?.type === 'ROUND_START')).toHaveLength(5); // Four rounds plus replay.
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});
