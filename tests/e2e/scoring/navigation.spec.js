const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');
const { seeded } = require('../../../src/testing/gameHarness');

test.afterEach(async ({ page, diagnostics }, info) => {
  const states = await S.history(page);
  await info.attach('round-navigation-state-history', { body: JSON.stringify(states, null, 2), contentType: 'application/json' });
  states.filter(Boolean).forEach(S.integrity);
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

test('protected round winner is shown SAFE on results and continues above 502', async ({ page }) => {
  await S.load(page, { hands: [['7H', 'AS'], ['3D'], ['4C']], scores: [490, 497, 0] });
  const ended = await S.play(page, '7H');
  expect(ended.state.players.map((p) => [p.score, p.eliminated])).toEqual([[590, false], [502, true], [5, false]]);
  await page.clock.resume();
  await S.button(page, 'See round results').click();
  await expect(page).toHaveURL(/\/results$/);
  await expect(page.getByText('SAFE', { exact: true })).toBeVisible();
  await expect(page.getByText('590 / 502', { exact: true })).toBeVisible();
  await expect(page.getByText('ELIMINATED', { exact: true })).toBeVisible();
  await S.button(page, 'Next Round').click();
  await expect(page).toHaveURL(/\/game$/);
  const states = await S.history(page);
  const fresh = states.find((s) => s?.round === 2 && s.lastEvent.type === 'ROUND_START');
  expect(fresh.players.map((p) => [p.score, p.eliminated, p.hand.length])).toEqual([[590, false, 7], [502, true, 0], [5, false, 7]]);
  expect(fresh.currentPlayer).toBe(2);
});

test('protected bot champion at 502 has an accurate Game Over explanation', async ({ page }) => {
  await S.load(page, { hands: [['6S', '3D'], ['7H', '4C']], scores: [497, 497] });
  await S.play(page, '6S');
  const ended = await S.bot(page);
  expect([ended.state.phase, ended.state.winnerId]).toEqual(['gameOver', 'p1']);
  expect(ended.state.players.map((p) => [p.score, p.eliminated])).toEqual([[502, true], [502, false]]);
  await page.clock.resume();
  await S.button(page, 'Game Over - final standings').click();
  await expect(page.getByText('Nova wins', { exact: true })).toBeVisible();
  await expect(page.getByText('Last player standing under 502', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Last player standing', { exact: true })).toBeVisible();
});

for (const destination of ['Home', 'Players']) test(`Game Over ${destination} navigation preserves standings and allows a fresh setup`, async ({ page }) => {
  await S.load(page, { hands: [['6S'], ['3D']], scores: [0, 497] });
  const ended = await S.play(page, '6S');
  await page.clock.resume();
  await S.button(page, 'Game Over - final standings').click();
  await S.button(page, destination).click();
  expect(await S.read(page)).toEqual(ended);
  if (destination === 'Home') {
    await expect(page).toHaveURL(/\/$/);
    await expect(S.button(page, 'Continue game')).toHaveCount(0);
    await S.button(page, 'Play vs Bots').click();
  }
  await expect(page).toHaveURL(/\/setup$/);
  await page.getByRole('textbox', { name: 'Your name' }).fill('New Player');
  await S.button(page, 'Deal the cards').click();
  await expect(page).toHaveURL(/\/game$/);
  const fresh = (await S.read(page)).state;
  expect(fresh.players[0].name).toBe('New Player');
  expect(fresh.players.every((p) => p.score === 0 && !p.eliminated && p.hand.length === 7)).toBe(true);
  expect(fresh.round).toBe(1);
});

test('three rounds via overlay retain cumulative scores and clear round feedback', async ({ page }) => {
  await S.load(page, { hands: [['7H', '3D'], ['4C']], scores: [20, 30] });
  let ended = await S.play(page, '7H');
  let total = [25, 35];
  for (let round = 2; round <= 3; round++) {
    let seed;
    for (let n = 1; n < 10000; n++) {
      const candidate = S.E.nextRound(ended.state, seeded(n));
      const move = candidate.currentPlayer === 1 ? S.chooseBotMove(candidate) : null;
      const afterBot = move?.type === 'PLAY_CARD' ? S.E.playCard(candidate, move) : move ? S.E.drawCard(candidate, seeded(7)) : candidate;
      if (candidate.players[0].hand.some((c) => c.id === '7H') && afterBot.currentPlayer === 0 && !afterBot.pendingDraw && !afterBot.pendingSkip) { seed = n; break; }
    }
    expect(seed).toBeDefined();
    await page.evaluate((n) => window.__CARD502_TEST__.setSeed(n), seed);
    await page.clock.runFor(500);
    await S.button(page, 'Next Round').scrollIntoViewIfNeeded();
    const before = await S.read(page);
    await S.clickFrozen(page, S.button(page, 'Next Round'));
    const fresh = await S.changed(page, before.version);
    expect(fresh.state.round).toBe(round);
    expect(fresh.state.players.map((p) => p.score)).toEqual(total);
    expect(fresh.state.players.map((p) => p.hand.length)).toEqual([7, 7]);
    await page.clock.runFor(600); // Advance deal animations, before the 900ms bot deadline.
    // A 7H winner can lose the next starter to the bot with a smaller hand score.
    if (fresh.state.currentPlayer === 1) await S.bot(page);
    ended = await S.play(page, '7H');
    expect(ended.state.phase).toBe('roundOver');
    total = ended.state.players.map((p, i) => {
      const points = p.hand.reduce((n, c) => n + (['7H', 'AS'].includes(c.id) ? 100 : c.rank === 'A' ? 20 : ['2', '8', 'J'].includes(c.rank) ? 30 : ['10', 'Q', 'K'].includes(c.rank) ? 10 : 5), 0);
      expect(p.score).toBe(total[i] + points);
      return p.score;
    });
    await expect(page.getByText('QA Player wins the round!', { exact: true })).toBeVisible();
  }
  expect((await S.history(page)).filter((s) => s?.lastEvent?.type === 'ROUND_END')).toHaveLength(3);
});

test('eliminated human spectates; both surviving bots act without revisiting the human seat', async ({ page }) => {
  await S.load(page, { hands: [['6S', '3D'], ['7H', '4C'], ['5D']], scores: [497, 0, 0] });
  await S.play(page, '6S');
  const ended = await S.bot(page);
  expect(ended.state.players[0]).toMatchObject({ score: 502, eliminated: true });
  expect(ended.state.phase).toBe('roundOver');
  await page.clock.runFor(500);
  await S.button(page, 'Next Round').scrollIntoViewIfNeeded();
  await S.clickFrozen(page, S.button(page, 'Next Round'));
  const fresh = await S.changed(page, ended.version);
  expect(fresh.state.players[0].hand).toEqual([]);
  expect(fresh.state.currentPlayer).toBe(1);
  await expect(page.getByRole('button', { name: /^Draw pile,/ })).toBeDisabled();
  await expect(S.button(page, 'Draw')).toHaveCount(0);
  await expect(S.button(page, 'Play')).toHaveCount(0);
  await expect(page.getByRole('button', { name: / of / })).toHaveCount(0);
  const moved = await S.bot(page);
  expect(moved.state.lastEvent.playerId).toBe('p1');
  expect(moved.state.currentPlayer).not.toBe(0);
  const movedAgain = await S.bot(page);
  expect(['p1', 'p2']).toContain(movedAgain.state.lastEvent.playerId);
  expect(movedAgain.state.currentPlayer).not.toBe(0);
  expect(movedAgain.state.players[0]).toMatchObject({ score: 502, eliminated: true, hand: [] });
});

test('previously eliminated seat is not scored again and results identify it as sitting out', async ({ page }) => {
  await S.load(page, { hands: [['6S'], [], ['3D']], scores: [10, 600, 20], eliminated: [1], effects: { round: 3 } });
  const ended = await S.play(page, '6S');
  expect(ended.state.players.map((p) => p.score)).toEqual([10, 600, 25]);
  expect(ended.state.roundResult.points).toEqual({ p0: 0, p2: 5 });
  expect(ended.state.roundResult.eliminatedIds).toEqual([]);
  await page.clock.resume();
  await S.button(page, 'See round results').click();
  await expect(page).toHaveURL(/\/results$/);
  const row = page.getByText('Nova', { exact: true }).filter({ visible: true }).locator('xpath=ancestor::div[.//*[normalize-space(.) = "/ 502"]][1]');
  await expect(row.getByText('Out of the game', { exact: true })).toBeVisible();
  await expect(row.getByText('600 / 502', { exact: true })).toBeVisible();
  await expect(row.getByText('ELIMINATED', { exact: true })).toHaveCount(0);
});
