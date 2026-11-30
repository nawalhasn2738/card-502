const { expect } = require('@playwright/test');
const E = require('../../../src/logic/engine');
const R = require('../../../src/logic/rules');
const { chooseBotMove } = require('../../../src/logic/bot');
const { seeded } = require('../../../src/testing/gameHarness');
const { createDeck } = require('../../../src/logic/deck');
const { handPoints } = require('../../../src/logic/scoring');
const ordinary = (c) => !['A', '2', '8', 'J'].includes(c.rank) && c.id !== '7H';
const button = (page, name) => page.getByRole('button', { name, exact: true });
const fullName = (c) => `${({ A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' })[c.rank] ?? c.rank} of ${c.suit[0].toUpperCase() + c.suit.slice(1)}`;
const symbols = { hearts: '\u2665', spades: '\u2660', clubs: '\u2663', diamonds: '\u2666' };
const cardButton = (page, c) => page.getByRole('button', { name: new RegExp(`^${fullName(c)}(?:,|$)`) });
const playButton = (page, c) => button(page, `Play ${c.rank}${symbols[c.suit]}`);
function scenario(predicate, count = 2) {
  for (let seed = 1; seed < 10000; seed++) {
    const state = E.createGame(Array.from({ length: count }, (_, i) => ({ name: i ? ['Nova', 'Blitz', 'Echo', 'Pixel', 'Atlas'][i - 1] : 'QA Player', isBot: i > 0 })), seeded(seed));
    const value = predicate(state);
    if (value) return { seed, state, value };
  }
  throw new Error('No seed matches scenario');
}
async function start(page, seed = 1, count = 2) {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__CARD502_TEST__);
  await page.evaluate((value) => window.__CARD502_TEST__.setSeed(value), seed);
  await button(page, 'Play vs Bots').click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('QA Player');
  if (count === 2) await button(page, 'Fewer bots').click();
  for (let i = 3; i < count; i++) await button(page, 'More bots').click();
  await button(page, 'Deal the cards').click();
  await expect(page).toHaveURL(/\/game$/);
  await expect(page.getByText('YOUR TURN', { exact: true })).toBeVisible();
  // Finish existing real-time deal animations before installing a virtual clock.
  await expect.poll(() => page.getByRole('button', { name: / of / }).evaluateAll((cards) => cards.length === 7 && cards.every((el) => {
    const style = getComputedStyle(el.parentElement);
    const m = new DOMMatrix(style.transform);
    return Number(style.opacity) === 1 && Math.abs(m.a - 1) < 0.0001 && Math.abs(m.d - 1) < 0.0001 && Math.abs(m.b) < 0.0001 && Math.abs(m.c) < 0.0001;
  }))).toBe(true);
  return read(page);
}
const read = (page) => page.evaluate(() => window.__CARD502_TEST__.read());
const history = (page) => page.evaluate(() => window.__CARD502_TEST__.history());
function integrity(state) {
  const ids = [...state.drawPile, ...state.discardPile, ...state.players.flatMap((p) => p.hand)].map((c) => c.id);
  expect(ids).toHaveLength(52);
  expect(new Set(ids).size).toBe(52);
  expect(ids.sort()).toEqual(createDeck().map((c) => c.id).sort());
}
async function visibleState(page, state) {
  await expect(page.getByRole('button', { name: / of / })).toHaveCount(state.players[0].hand.length);
  await expect(page.getByText('DECK', { exact: true }).locator('..')).toHaveText(`DECK${state.drawPile.length}`);
  await expect(page.getByText('PILE', { exact: true }).locator('..')).toHaveText(`PILE${state.discardPile.length}`);
  await expect(page.getByText('in hand', { exact: true }).locator('..')).toHaveText(`${handPoints(state.players[0].hand)}in hand`);
  for (const player of state.players.slice(1)) {
    await expect(page.getByText(player.name, { exact: true }).locator('..').getByText(String(player.hand.length), { exact: true })).toBeVisible();
  }
}
async function tap(page, card, frozen = false) {
  const locator = cardButton(page, card);
  if (!frozen) await locator.scrollIntoViewIfNeeded();
  let point;
  // Cards overlap and selection changes stacking. Hit-test the rendered card
  // for an exposed point rather than forcing through its neighbour.
  await expect.poll(async () => {
    point = await locator.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      for (let y = Math.max(8, rect.top + 12); y < Math.min(innerHeight - 8, rect.bottom - 12); y += 8) {
        for (let x = Math.max(8, rect.left + 8); x < Math.min(innerWidth - 8, rect.right - 8); x += 6) {
          if (el.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      }
      return null;
    });
    return !!point;
  }).toBe(true);
  await page.mouse.click(point.x, point.y);
}
async function freeze(page) {
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
}
async function clickFrozen(page, locator) {
  await expect(locator).toBeVisible();
  await expect(locator).toBeEnabled();
  const box = await locator.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
async function changed(page, version) {
  await expect.poll(async () => (await read(page)).version).toBeGreaterThan(version);
  return read(page);
}
function botOrdinary(state) {
  const move = chooseBotMove(state);
  return move.type === 'PLAY_CARD' && ordinary(state.players[state.currentPlayer].hand.find((c) => c.id === move.cardId));
}
module.exports = { E, R, chooseBotMove, ordinary, button, fullName, cardButton, playButton, symbols, scenario, start, read, history, integrity, visibleState, tap, freeze, clickFrozen, changed, botOrdinary };
