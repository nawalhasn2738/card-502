const { expect } = require('@playwright/test');
const H = require('./gameplay');
const { createDeck } = require('../../../src/logic/deck');
const { seeded, validateFixture } = require('../../../src/testing/gameHarness');
const card = (id) => { const value = createDeck().find((c) => c.id === id); if (!value) throw new Error(`Unknown card ${id}`); return value; };
function fixture({ hands, top = '9S', scores = [], eliminated = [], drawTop = [], effects = {} }) {
  const s = H.E.createGame(hands.map((_, i) => ({ name: i ? ['Nova', 'Blitz', 'Echo', 'Pixel', 'Atlas'][i - 1] : 'QA Player', isBot: i > 0 })), seeded(42));
  s.players.forEach((p, i) => { p.hand = hands[i].map(card); p.score = scores[i] ?? 0; p.eliminated = eliminated.includes(i); });
  s.discardPile = [card(top)];
  const used = new Set([...hands.flat(), top, ...drawTop]);
  s.drawPile = [...createDeck().filter((c) => !used.has(c.id)), ...drawTop.map(card).reverse()];
  Object.assign(s, effects);
  return validateFixture(s);
}
async function load(page, options, useClock = true) {
  const state = fixture(options);
  await page.goto('/');
  await page.waitForFunction(() => !!window.__CARD502_TEST__);
  const initial = await H.read(page);
  await page.evaluate((value) => {
    window.__CARD502_TEST__.setSeed(42);
    window.__CARD502_TEST__.loadFixture(value);
  }, state);
  await H.changed(page, initial.version);
  // Install a conserved mid-round position before mounting the table, then use
  // the normal Home Continue action. Setup/dealing is covered by Phases 1/2.
  await H.button(page, 'Continue game').click();
  await expect(page).toHaveURL(/\/game$/);
  await expect(page.getByRole('button', { name: / of / })).toHaveCount(state.players[0].hand.length);
  let previousGeometry;
  await expect.poll(async () => {
    const geometry = await page.getByRole('button', { name: / of / }).evaluateAll((cards) => cards.map((el) => {
      const style = getComputedStyle(el.parentElement); const m = new DOMMatrix(style.transform);
      const r = el.getBoundingClientRect();
      return { opacity: Number(style.opacity), a: m.a, b: m.b, c: m.c, d: m.d,
        rect: [r.x, r.y, r.width, r.height].map((value) => Math.round(value * 100) / 100) };
    }));
    const serialized = JSON.stringify(geometry);
    const settled = geometry.every((g) => g.opacity === 1 && Math.abs(g.a - 1) < 0.0001 && Math.abs(g.d - 1) < 0.0001 && Math.abs(g.b) < 0.0001 && Math.abs(g.c) < 0.0001);
    const stable = settled && serialized === previousGeometry;
    previousGeometry = serialized;
    return stable;
  }).toBe(true);
  if (useClock) await H.freeze(page);
  return H.read(page);
}
async function openJackLive(page, id = 'JC') {
  const before = await H.read(page);
  await H.tap(page, card(id));
  await H.playButton(page, card(id)).click();
  await expect(H.button(page, 'Call Hearts')).toBeVisible();
  expect(await H.read(page)).toEqual(before);
  return before;
}
async function play(page, id, suit) {
  const before = await H.read(page);
  if (id.startsWith('J')) {
    // Do not freeze a sheet spring mid-entry: let real browser actionability
    // prove the option is stable, then pause before the move starts a bot timer.
    await page.clock.resume();
    await openJackLive(page, id);
    const option = H.button(page, typeof suit === 'object' ? `Call value ${suit.chosenRank}` : `Call ${suit[0].toUpperCase() + suit.slice(1)}`);
    await option.click({ trial: true });
    // No bot is scheduled until a suit is chosen. A roomy future checkpoint
    // avoids racing a near-now pause against host/renderer IPC latency.
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60_000));
    await H.clickFrozen(page, option);
  } else {
    await H.tap(page, card(id), true);
    await page.clock.runFor(32);
    await expect(H.playButton(page, card(id))).toBeEnabled();
    await H.clickFrozen(page, H.playButton(page, card(id)));
  }
  const after = await H.changed(page, before.version);
  await page.clock.runFor(250);
  return after;
}
async function action(page, name) {
  const before = await H.read(page);
  await H.clickFrozen(page, H.button(page, name).last());
  const after = await H.changed(page, before.version);
  await page.clock.runFor(250);
  return after;
}
async function bot(page) {
  const before = await H.read(page);
  expect(before.state.players[before.state.currentPlayer].isBot).toBe(true);
  await page.clock.runFor(900);
  const after = await H.changed(page, before.version);
  expect(after.version).toBe(before.version + 1);
  await page.clock.runFor(250);
  return after;
}
async function restart(page) {
  await page.clock.resume();
  await H.button(page, 'Game menu').last().click();
  await H.button(page, 'Restart game').click();
  const before = await H.read(page);
  await H.button(page, 'Restart').click();
  const after = await H.changed(page, before.version);
  expect(after.state.phase).toBe('playing');
  expect(after.state.round).toBe(1);
  expect(after.state.players.every((p) => p.hand.length === 7 && p.score === 0 && !p.eliminated)).toBe(true);
  expect([after.state.pendingDraw, after.state.pendingType, after.state.pendingSkip, after.state.chosenSuit, after.state.roundResult]).toEqual([0, null, false, null, null]);
  await expect(H.button(page, 'Play')).toBeDisabled();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
  return after;
}
module.exports = { ...H, fixture, load, card, openJackLive, play, action, bot, restart };
