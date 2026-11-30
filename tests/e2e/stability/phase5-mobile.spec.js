const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');
const { createDeck } = require('../../../src/logic/deck');

test.afterEach(async ({ diagnostics }) => {
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

for (const [name, top, hands, effects, action] of [
  ['draw', '9S', [['3D', '4D'], ['5C', '6C']], {}, 'Draw a card'],
  ['penalty', '2C', [['2S', '6D'], ['3D', '4C']], { pendingDraw: 8, pendingType: 'two' }, 'Take 8'],
  ['skip', '8C', [['8S', '6D'], ['3D', '4C']], { pendingSkip: true }, 'Accept skip'],
]) test(`320x568: ${name} prompt and action remain readable and clickable`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const initial = await S.load(page, { top, hands, effects });
  const control = S.button(page, action).last(); // Draw also has a pile shortcut.
  const box = await control.boundingBox();
  const label = await control.getByText(action, { exact: true }).boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(568);
  expect(label.x).toBeGreaterThanOrEqual(box.x);
  expect(label.x + label.width).toBeLessThanOrEqual(box.x + box.width);
  expect(label.y + label.height).toBeLessThanOrEqual(box.y + box.height);
  expect(box.height).toBeGreaterThanOrEqual(48);
  const moved = await S.action(page, action);
  expect(moved.version).toBe(initial.version + 1);
  expect(moved.state.currentPlayer).toBe(1);
  expect(moved.state.players[0].hand.length).toBe(2 + (name === 'draw' ? 1 : name === 'penalty' ? 8 : 0));
});

test('large hands scroll horizontally to every card without page overflow or an unintended play', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const cards = createDeck().filter((c) => !['9S', '3D', '4D'].includes(c.id)).slice(0, 20).map((c) => c.id);
  const initial = await S.load(page, { hands: [cards, ['3D', '4D']] });
  const buttons = page.getByRole('button', { name: / of / });
  const last = buttons.last();
  const region = await buttons.first().evaluate((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (p.scrollWidth > p.clientWidth && ['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) {
        const r = p.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
      }
    }
    return null;
  });
  expect(region).not.toBeNull();
  await page.mouse.move(region.x + region.w / 2, region.y + region.h / 2);
  await page.mouse.wheel(2000, 0);
  await page.clock.runFor(500);
  await expect.poll(() => last.evaluate((el) => {
    const r = el.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0;
  })).toBe(true);
  expect(await S.read(page)).toEqual(initial);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(S.button(page, 'Draw')).toBeVisible();
});

test('repeated pause, Escape and reopen cycles leave exactly one dialog and one working card action', async ({ page }) => {
  const initial = await S.load(page, { hands: [['6S', 'JC'], ['3D', '4D']] }, false);
  for (let i = 0; i < 10; i++) {
    await S.button(page, 'Game menu').click();
    await expect(page.getByRole('dialog', { name: 'Paused' })).toHaveCount(1);
    await S.button(page, 'Resume').click({ trial: true });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(await S.read(page)).toEqual(initial);
  await S.cardButton(page, S.card('6S')).focus();
  await page.keyboard.press('Enter');
  await S.playButton(page, S.card('6S')).click();
  const moved = await S.changed(page, initial.version);
  expect(moved.version).toBe(initial.version + 1);
  expect(moved.state.players[0].hand).toHaveLength(1);
});

test('results preserve the visual distinction for a previously eliminated player after entering animation', async ({ page }) => {
  await S.load(page, { hands: [['6S'], [], ['3D']], scores: [10, 600, 20], eliminated: [1] });
  await S.play(page, '6S');
  await page.clock.resume();
  await S.button(page, 'See round results').click();
  await expect(page).toHaveURL(/\/results$/);
  const row = page.getByText('Nova', { exact: true }).filter({ visible: true })
    .locator('xpath=ancestor::div[.//*[normalize-space(.) = "/ 502"]][1]');
  await expect(row.getByText('Out of the game', { exact: true })).toBeVisible();
  // The score reveal finishes after the row's entrance, so a transient opacity
  // during the fade cannot make this regression pass accidentally.
  await expect(page.getByText('25 / 502', { exact: true })).toBeVisible();
  await expect(row).toHaveCSS('opacity', '0.45');
});

test('Home describes a completed round accurately and Continue retains its results', async ({ page }) => {
  await S.load(page, { hands: [['6S'], ['3D']] });
  const ended = await S.play(page, '6S');
  await page.clock.resume();
  await S.button(page, 'Game menu').last().click();
  await S.button(page, 'Return to Home').click();
  await expect(page.getByText('Round 1 complete', { exact: true })).toBeVisible();
  expect(await S.read(page)).toEqual(ended);
  await S.button(page, 'Continue game').click();
  await expect(page.getByText('QA Player wins the round!', { exact: true })).toBeVisible();
  await S.button(page, 'Next Round').click();
  const fresh = await S.changed(page, ended.version);
  expect([fresh.state.phase, fresh.state.round, fresh.state.roundResult]).toEqual(['playing', 2, null]);
});
