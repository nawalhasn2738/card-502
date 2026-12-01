const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');

test('after human elimination bots advance rounds, finish the game and expose History without manual Next Round', async ({ page, diagnostics }, info) => {
  await S.load(page, { hands: [['6S', '3D'], ['7H', '4C'], ['5D']], scores: [497, 470, 470] });
  await S.play(page, '6S');
  const eliminated = await S.bot(page);
  expect(eliminated.state.players[0]).toMatchObject({ score: 502, eliminated: true });
  expect(eliminated.state.phase).toBe('roundOver');
  await page.evaluate(() => window.__CARD502_TEST__.setSeed(16));
  await page.clock.runFor(3000);
  const fresh = await S.read(page);
  expect([fresh.state.round, fresh.state.phase]).toEqual([2, 'playing']);
  expect(fresh.state.players.map((p) => [p.score, p.hand.length])).toEqual([[502, 0], [475, 7], [475, 7]]);
  for (let i = 0; i < 80; i++) {
    const state = (await S.read(page)).state;
    S.integrity(state);
    if (state.phase === 'gameOver') break;
    expect(state.players[state.currentPlayer].isBot).toBe(true);
    await page.clock.runFor(900);
  }
  const final = (await S.read(page)).state;
  expect([final.phase, final.round, final.winnerId]).toEqual(['gameOver', 2, 'p2']);
  expect(final.players.map((p) => p.score)).toEqual([502, 600, 480]);
  await page.clock.runFor(3500);
  await expect(page).toHaveURL(/\/game-over$/);
  await expect(page.getByText('Blitz wins', { exact: true })).toBeVisible();
  await expect(page.getByText(/Game history could not be saved/)).toBeVisible();
  await page.clock.resume();
  await S.button(page, 'View game history').click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByText('History is unavailable', { exact: true })).toBeVisible();
  const states = await S.history(page);
  expect(states.filter((s) => s?.round === 2 && s.lastEvent.type === 'ROUND_START')).toHaveLength(1);
  expect(states.filter((s) => s?.phase === 'gameOver')).toHaveLength(1);
  await info.attach('spectator-complete-game', { body: JSON.stringify(states, null, 2), contentType: 'application/json' });
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
});

test('pause suspends automatic spectator redeal until Resume', async ({ page }) => {
  await S.load(page, { hands: [['6S', '3D'], ['7H', '4C'], ['5D']], scores: [497, 470, 470] });
  await S.play(page, '6S');
  const ended = await S.bot(page);
  await S.clickFrozen(page, S.button(page, 'Game menu').filter({ visible: true }).last());
  await page.clock.runFor(5000);
  expect(await S.read(page)).toEqual(ended);
  await S.clickFrozen(page, S.button(page, 'Resume'));
  await page.clock.runFor(3100);
  expect((await S.read(page)).state.round).toBe(2);
});
