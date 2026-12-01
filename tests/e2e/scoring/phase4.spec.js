const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');
const { createDeck } = require('../../../src/logic/deck');
const { seeded } = require('../../../src/testing/gameHarness');

// Independent score oracle: do not use the implementation under audit.
const value = (c) => ['7H', 'AS'].includes(c.id) ? 100 : c.rank === 'A' ? 20 :
  ['2', '8', 'J'].includes(c.rank) ? 30 : ['10', 'Q', 'K'].includes(c.rank) ? 10 : 5;
const sum = (hand) => hand.reduce((n, c) => n + value(c), 0);
// Router retains a hidden game screen, including opponent names. Scope to the
// visible result name, then its own row rather than hidden route ancestors.
const resultRow = (page, name) => page.getByText(name, { exact: true }).filter({ visible: true })
  .locator('xpath=ancestor::div[.//*[normalize-space(.) = "/ 502"]][1]');

test.afterEach(async ({ page, diagnostics }, info) => {
  const states = await S.history(page);
  await info.attach('scoring-state-history', { body: JSON.stringify(states, null, 2), contentType: 'application/json' });
  states.filter(Boolean).forEach(S.integrity);
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

async function assertEnd(page, before, after, winner = 'p0') {
  const state = after.state;
  expect(['roundOver', 'gameOver']).toContain(state.phase);
  expect(state.roundResult.winnerId).toBe(winner);
  expect(state.roundResult.endedBy).toBe(winner);
  for (const p of state.players) {
    const old = before.state.players.find((q) => q.id === p.id);
    if (old.eliminated) {
      expect(p.score).toBe(old.score);
      expect(state.roundResult.points[p.id]).toBeUndefined();
    } else {
      expect(state.roundResult.points[p.id]).toBe(sum(p.hand));
      expect(p.score).toBe(old.score + sum(p.hand));
    }
    await expect(page.getByText(`${p.name}: ${p.score} points / ${p.hand.length} cards${p.eliminated ? ' / OUT' : ''}`, { exact: true })).toBeVisible();
  }
  expect([state.pendingDraw, state.pendingType, state.pendingSkip, state.chosenSuit]).toEqual([0, null, false, null]);
  await expect(page.getByRole('button', { name: /^Draw pile,/ })).toBeDisabled();
  if (state.players[0].eliminated) {
    await expect(S.button(page, 'Draw')).toHaveCount(0);
    await expect(S.button(page, 'Play')).toHaveCount(0);
  } else {
    await expect(S.button(page, 'Draw')).toBeDisabled();
    await expect(S.button(page, 'Play')).toBeDisabled();
  }
  const snapshot = await S.read(page);
  await page.clock.runFor(3000);
  expect(await S.read(page)).toEqual(snapshot); // No post-round bot callback or double score.
}

async function results(page, state) {
  await page.clock.resume();
  await S.button(page, 'See round results').click();
  await expect(page).toHaveURL(/\/results$/);
  for (const p of state.players) {
    const row = resultRow(page, p.isBot ? p.name : `${p.name} (you)`);
    await expect(row.getByText(`${p.score} / 502`, { exact: true })).toBeVisible();
    const points = state.roundResult.points[p.id];
    if (points === undefined) await expect(row.getByText('Out of the game', { exact: true })).toBeVisible();
    else await expect(row.getByText(points ? `+${points}` : '0', { exact: true })).toBeVisible();
    if (state.roundResult.eliminatedIds.includes(p.id)) await expect(row.getByText('ELIMINATED', { exact: true })).toBeVisible();
    if (p.id === state.roundResult.winnerId) await expect(row.getByText('WINNER', { exact: true })).toBeVisible();
  }
}

async function next(page, before) {
  const locator = S.button(page, 'Next Round');
  await locator.scrollIntoViewIfNeeded();
  const old = before.state;
  // On the results route the clock is running, but no bot is scheduled there.
  await locator.click({ trial: true });
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60_000));
  await S.clickFrozen(page, locator);
  const after = await S.changed(page, before.version);
  expect(after.version).toBe(before.version + 1);
  const state = after.state;
  expect([state.phase, state.round, state.roundResult, state.winnerId]).toEqual(['playing', old.round + 1, null, null]);
  const active = old.players.filter((p) => !p.eliminated);
  const starter = active.reduce((a, b) => old.roundResult.points[b.id] < old.roundResult.points[a.id] ? b : a);
  expect(state.currentPlayer).toBe(old.players.findIndex((p) => p.id === starter.id));
  expect(state.roundStarter).toBe(state.currentPlayer);
  expect([state.pendingDraw, state.pendingType, state.pendingSkip, state.chosenSuit]).toEqual([0, null, false, null]);
  state.players.forEach((p, i) => {
    expect([p.score, p.eliminated]).toEqual([old.players[i].score, old.players[i].eliminated]);
    expect(p.hand).toHaveLength(p.eliminated ? 0 : 7);
  });
  expect(state.drawPile).toHaveLength(51 - active.length * 7);
  expect(state.discardPile).toHaveLength(1);
  expect(S.R.isOpeningCard(state.discardPile[0])).toBe(true);
  S.integrity(state);
  await expect(page).toHaveURL(/\/game$/);
  await page.clock.runFor(500);
  await expect(S.button(page, 'Play')).toBeDisabled();
  await expect(page.getByText(/doesn.t fit|Wait for|could not be dealt/)).toHaveCount(0);
  return after;
}

const groups = [
  ['7H', ['7H'], 100], ['AS', ['AS'], 100],
  ['other Aces', ['AH', 'AC', 'AD'], 60],
  ...['2', '8', 'J'].map((rank) => [`all ${rank}s`, createDeck().filter((c) => c.rank === rank).map((c) => c.id), 120]),
  ['tens and faces', createDeck().filter((c) => ['10', 'Q', 'K'].includes(c.rank)).map((c) => c.id), 120],
  ['ordinary ranks', createDeck().filter((c) => ['3', '4', '5', '6', '7', '9'].includes(c.rank) && !['7H', '6S', '9S'].includes(c.id)).map((c) => c.id), 105],
];
for (const [label, cards, points] of groups) {
  test(`score category: ${label} contributes exactly ${points}, including results UI`, async ({ page }) => {
    const before = await S.load(page, { hands: [['6S'], cards], scores: [15, 25] });
    const after = await S.play(page, '6S');
    expect(after.state.roundResult.points).toEqual({ p0: 0, p1: points });
    await assertEnd(page, before, after);
    await results(page, after.state);
    expect((await S.read(page)).state).toEqual(after.state);
  });
}

test('mixed hands score every card once across all six seats', async ({ page }) => {
  const before = await S.load(page, { hands: [['7H', 'AS', '4D'], ['AH', '2C', 'QC'], ['8H', 'JC', '10D'], ['KS', '7D', '3H'], ['AD', '9C'], ['AC', '5C']], scores: [10, 20, 30, 40, 50, 60] });
  const after = await S.play(page, '7H');
  expect(after.state.roundResult.points).toEqual({ p0: 105, p1: 60, p2: 70, p3: 20, p4: 25, p5: 25 });
  await assertEnd(page, before, after);
  await results(page, after.state);
});

for (const [initial, total, out] of [[496, 501, false], [497, 502, true], [498, 503, true]]) {
  test(`threshold: ${initial} plus five becomes ${total}, eliminated=${out}`, async ({ page }) => {
    const before = await S.load(page, { hands: [['6S'], ['3D'], ['4C']], scores: [0, initial, 0] });
    const after = await S.play(page, '6S');
    expect(after.state.players[1]).toMatchObject({ score: total, eliminated: out });
    expect(after.state.roundResult.eliminatedIds).toEqual(out ? ['p1'] : []);
    await assertEnd(page, before, after);
    await results(page, after.state);
    await next(page, await S.read(page));
  });
}

test('7H winner above 502 is SAFE; protection takes precedence over all-cross fallback', async ({ page }) => {
  const before = await S.load(page, { hands: [['7H', 'AS'], ['3D'], ['4C']], scores: [490, 497, 499] });
  const after = await S.play(page, '7H');
  expect(after.state.players.map((p) => [p.score, p.eliminated])).toEqual([[590, false], [502, true], [504, true]]);
  expect([after.state.phase, after.state.winnerId]).toEqual(['gameOver', 'p0']);
  await assertEnd(page, before, after);
  // The table advertises the protected champion, even above 502.
  await expect(page.getByText('QA Player wins the game!', { exact: true })).toBeVisible();
  await page.clock.resume();
  await S.button(page, 'Game Over - final standings').click();
  await expect(page.getByText('You win!', { exact: true })).toBeVisible();
  await expect(page.getByText('590', { exact: true })).toBeVisible();
});

for (const [label, hands, top, effects, played, drawTop, expected] of [
  ['final 2', [['2S'], ['4C']], '9S', {}, '2S', ['AS', '7H'], 205],
  ['final AS', [['AS'], ['4C']], '9S', {}, 'AS', ['7H', 'AH', '2C', 'QC', '3D'], 170],
  ['final counter Ace', [['AH'], ['4C']], 'AS', { pendingDraw: 5, pendingType: 'ace' }, 'AH', ['7H', 'AD', '2C', 'QC', '3D', 'KC', 'JC', '10C', '9C', '8C'], 255],
]) {
  test(`${label}: forced cards are included in terminal score before results`, async ({ page }) => {
    const before = await S.load(page, { hands, top, effects, drawTop });
    const after = await S.play(page, played);
    expect(after.state.roundResult.points).toEqual({ p0: 0, p1: expected });
    expect(after.state.players[1].hand.map((c) => c.id)).toEqual(['4C', ...drawTop]);
    await assertEnd(page, before, after);
    await results(page, after.state);
    await next(page, await S.read(page));
  });
}

test('7H winner with more points does not override lowest scorer; ties use seat order', async ({ page }) => {
  const before = await S.load(page, { hands: [['7H', 'AS'], ['3D'], ['4C']], scores: [0, 300, 0] });
  const after = await S.play(page, '7H');
  expect(after.state.roundResult.points).toEqual({ p0: 100, p1: 5, p2: 5 });
  await assertEnd(page, before, after);
  await results(page, after.state);
  const fresh = await next(page, await S.read(page));
  expect(fresh.state.currentPlayer).toBe(1); // Nova's cumulative 305 does not change the tie.
  const moved = await S.bot(page);
  expect(moved.state.lastEvent.playerId).toBe('p1');
});

test('eliminated seats remain out on redeal and bot turns skip consecutive eliminated players', async ({ page }) => {
  const before = await S.load(page, { hands: [['7H', 'AS'], ['3D'], ['4C'], ['5D'], ['6C']], scores: [0, 497, 500, 0, 0] });
  const after = await S.play(page, '7H');
  expect(after.state.roundResult.eliminatedIds).toEqual(['p1', 'p2']);
  await assertEnd(page, before, after);
  await results(page, after.state);
  const fresh = await next(page, await S.read(page));
  expect(fresh.state.currentPlayer).toBe(3);
  for (let i = 0; i < 2; i++) {
    const moved = await S.bot(page);
    expect(['p3', 'p4']).toContain(moved.state.lastEvent.playerId);
    expect(moved.state.players.slice(1, 3).map((p) => [p.score, p.hand.length, p.eliminated])).toEqual([[502, 0, true], [505, 0, true]]);
    if (!moved.state.players[moved.state.currentPlayer].isBot) break;
  }
});

test('two actual rounds accumulate scores, eliminate consecutively and finish without state replacement', async ({ page }) => {
  const before = await S.load(page, { hands: [['6S'], ['3D'], ['4C']], scores: [0, 497, 490] });
  const ended = await S.play(page, '6S');
  await assertEnd(page, before, ended);
  expect(ended.state.players.map((p) => p.score)).toEqual([0, 502, 495]);
  // Control only the shuffle, then use the real Next Round, card and scoring paths.
  let seed;
  for (let n = 1; n < 10000; n++) {
    const state = S.E.nextRound(ended.state, seeded(n));
    if (state.players[0].hand.some((c) => c.id === '7H') && sum(state.players[2].hand) >= 10) { seed = n; break; }
  }
  expect(seed).toBeDefined();
  await page.evaluate((n) => window.__CARD502_TEST__.setSeed(n), seed);
  await results(page, ended.state);
  const fresh = await next(page, await S.read(page));
  const final = await S.play(page, '7H');
  await assertEnd(page, fresh, final);
  expect(final.state.round).toBe(2);
  expect(final.state.players[2].score).toBe(495 + sum(final.state.players[2].hand));
  expect(final.state.players[1]).toMatchObject({ score: 502, eliminated: true, hand: [] });
  expect(final.state.roundResult.eliminatedIds).toEqual(['p2']);
  expect([final.state.phase, final.state.winnerId]).toEqual(['gameOver', 'p0']);
  expect((await S.history(page)).filter((s) => s?.lastEvent?.type === 'ROUND_START')).toHaveLength(2); // Fixture plus real round two.
});

for (const champion of ['human', 'bot']) {
  test(`${champion} champion: accurate standings, no further actions, rapid fresh restart`, async ({ page }) => {
    const before = await S.load(page, champion === 'human'
      ? { hands: [['6S'], ['3D']], scores: [0, 497] }
      : { hands: [['6S', '3D'], ['4S']], scores: [497, 0] });
    let ended = await S.play(page, '6S');
    if (champion === 'bot') ended = await S.bot(page);
    await assertEnd(page, before, ended, champion === 'human' ? 'p0' : 'p1');
    await expect(S.button(page, 'Next Round')).toHaveCount(0);
    await page.clock.resume();
    if (champion === 'human') await S.button(page, 'Game Over - final standings').click();
    await expect(page).toHaveURL(/\/game-over$/);
    await expect(page.getByText(champion === 'human' ? 'You win!' : 'Nova wins', { exact: true })).toBeVisible();
    for (const p of ended.state.players) {
      const row = page.getByText(p.isBot ? p.name : `${p.name} (you)`, { exact: true }).filter({ visible: true }).locator('..');
      await expect(row.getByText(String(p.score), { exact: true })).toBeVisible();
    }
    const replay = S.button(page, 'Play again');
    await replay.click({ trial: true });
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60_000));
    const box = await replay.boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 0 });
    const fresh = await S.changed(page, ended.version);
    await expect(page).toHaveURL(/\/game$/);
    expect(fresh.version).toBe(ended.version + 1);
    expect(fresh.state.players.map((p) => [p.score, p.eliminated, p.hand.length])).toEqual([[0, false, 7], [0, false, 7]]);
    expect([fresh.state.round, fresh.state.roundResult, fresh.state.winnerId, fresh.state.pendingDraw, fresh.state.pendingType, fresh.state.pendingSkip, fresh.state.chosenSuit]).toEqual([1, null, null, 0, null, false, null]);
    await page.clock.runFor(500);
    await expect(S.button(page, 'Play')).toBeDisabled();
    await expect(page.getByText(/doesn.t fit|Wait for|could not be dealt/)).toHaveCount(0);
    expect((await S.read(page)).version).toBe(fresh.version);
  });
}

test('overlay Next Round responds once to rapid repeated submission', async ({ page }) => {
  await S.load(page, { hands: [['6S'], ['3D']] });
  const ended = await S.play(page, '6S');
  const locator = S.button(page, 'Next Round');
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 0 });
  const fresh = await S.changed(page, ended.version);
  expect(fresh.version).toBe(ended.version + 1);
  expect(fresh.state.round).toBe(2);
  expect(fresh.state.players.map((p) => p.score)).toEqual([0, 5]);
  expect(fresh.state.players.map((p) => p.hand.length)).toEqual([7, 7]);
});
