const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');
const { RANKS } = require('../../../src/logic/constants');
const hands = [['6S', 'JC', '7H', '5D', '4D', '10C', '9H'], ['3C', '4C'], ['3D', '5C'], ['8D', '6C'], ['9C', 'QD'], ['KD', 'AD']];
test.afterEach(async ({ diagnostics }) => {
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

async function inside(page, locator) {
  await expect(locator).toBeVisible();
  const r = await locator.boundingBox();
  const size = page.viewportSize();
  expect(r.x).toBeGreaterThanOrEqual(0);
  expect(r.y).toBeGreaterThanOrEqual(0);
  expect(r.x + r.width).toBeLessThanOrEqual(size.width + 1);
  expect(r.y + r.height).toBeLessThanOrEqual(size.height + 1);
}

test('320x568 keeps game piles, hand and both actions inside the usable viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await S.load(page, { hands });
  await inside(page, S.button(page, 'Draw'));
  await inside(page, S.button(page, 'Play'));
  await inside(page, S.button(page, 'Draw a card'));
  await S.tap(page, S.card('6S'), true);
  await page.clock.runFor(500);
  await inside(page, S.playButton(page, S.card('6S')));
  const moved = await S.play(page, '6S');
  expect(moved.state.currentPlayer).toBe(1);
});

test('name input has a visible focus indicator and keyboard validation remains usable', async ({ page }) => {
  await page.goto('/');
  await S.button(page, 'Play vs Bots').click();
  const input = page.getByRole('textbox', { name: 'Your name' });
  await input.focus();
  await expect(input).toBeFocused();
  await expect(input.locator('..')).toHaveCSS('border-top-color', 'rgb(233, 196, 106)');
  await input.press('Tab');
  await expect(input.locator('..')).not.toHaveCSS('border-top-color', 'rgb(233, 196, 106)');
  await S.button(page, 'Deal the cards').click();
  await expect(page.getByRole('alert')).toHaveText('Please enter your name.');
  await input.fill('   Ada   ');
  await page.setViewportSize({ width: 375, height: 360 });
  await input.focus();
  await inside(page, input);
  await inside(page, S.button(page, 'Deal the cards'));
  await S.button(page, 'Deal the cards').click();
  await expect(page).toHaveURL(/\/game$/);
  expect((await S.read(page)).state.players[0].name).toBe('Ada');
});

test('pause cancels the pending bot timer and Resume schedules exactly one fresh turn', async ({ page }) => {
  await S.load(page, { hands: [['6S', '5D'], ['4S', '3D']] });
  const played = await S.play(page, '6S');
  await S.button(page, 'Game menu').press('Enter');
  await page.clock.runFor(3000);
  expect(await S.read(page)).toEqual(played);
  const sheet = page.getByRole('dialog', { name: 'Paused' });
  const resume = sheet.getByRole('button', { name: 'Resume', exact: true });
  await expect(sheet).toBeVisible();
  // Let the sheet finish entering while pause keeps the bot timer cancelled.
  await page.clock.resume();
  await expect(resume).toBeVisible();
  await expect(resume).toBeEnabled();
  await resume.click({ trial: true });
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60_000));
  // Keyboard activation uses the actual control without waiting for frozen RAFs.
  await resume.press('Enter');
  await expect(sheet).toHaveCount(0);
  await page.clock.runFor(900);
  const moved = await S.changed(page, played.version);
  expect(moved.version).toBe(played.version + 1);
  expect(moved.state.lastEvent).toMatchObject({ type: 'PLAY', playerId: 'p1' });
  await page.clock.runFor(3000);
  expect(await S.read(page)).toEqual(moved);
});

test('existing upward swipe plays one card while a horizontal hand drag does not play', async ({ page }) => {
  const initial = await S.load(page, { hands: [['6S', 'JC', '7H', '5D', '4D', '10C', '9H'], ['3D', '4C']] });
  await S.tap(page, S.card('6S'), true);
  await page.clock.runFor(500);
  let r = await S.cardButton(page, S.card('6S')).boundingBox();
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 6 }); await page.mouse.up();
  await page.clock.runFor(300);
  expect(await S.read(page)).toEqual(initial);
  r = await S.cardButton(page, S.card('6S')).boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
  for (let dy = 20; dy <= 100; dy += 20) {
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2 - dy);
    await page.clock.runFor(16);
  }
  await page.mouse.up();
  const moved = await S.changed(page, initial.version);
  expect(moved.version).toBe(initial.version + 1);
  expect(moved.state.players[0].hand).toHaveLength(6);
  expect(S.R.topCard(moved.state).id).toBe('6S');
});

test.describe('touch input', () => {
  test.use({ hasTouch: true });
  test('touch selects, repeated Play taps commit once, and Draw responds on the next human turn', async ({ page }) => {
    const initial = await S.load(page, { hands: [['6S', '5D'], ['4S', '3D']] });
    const card = S.cardButton(page, S.card('6S'));
    const r = await card.boundingBox();
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await page.clock.runFor(500);
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    const play = await S.playButton(page, S.card('6S')).boundingBox();
    await page.touchscreen.tap(play.x + play.width / 2, play.y + play.height / 2);
    await page.touchscreen.tap(play.x + play.width / 2, play.y + play.height / 2);
    const moved = await S.changed(page, initial.version);
    expect(moved.version).toBe(initial.version + 1);
    const bot = await S.bot(page);
    expect(bot.state.currentPlayer).toBe(0);
    await page.clock.runFor(500);
    const draw = S.button(page, 'Draw a card').or(S.button(page, 'Draw'));
    // The pile's action is named Draw a card even when the action-row label is Draw.
    const target = S.button(page, 'Draw a card').first();
    await expect(draw.first()).toBeEnabled();
    const b = await target.boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    const drawn = await S.changed(page, bot.version);
    expect(drawn.state.players[0].hand).toHaveLength(2);
    expect(drawn.state.currentPlayer).toBe(1);
  });
});

test('new-game replacement dialog cancels safely and confirms a fresh setup', async ({ page }) => {
  const initial = await S.load(page, { hands: [['6S', 'JC'], ['3D', '4D']] }, false);
  await S.button(page, 'Game menu').click();
  await S.button(page, 'Return to Home').click();
  await S.button(page, 'New game').click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('New player');
  await S.button(page, 'Deal the cards').click();
  await expect(page.getByRole('dialog', { name: 'Replace the current game?' })).toBeVisible();
  await S.button(page, 'Cancel').click();
  expect(await S.read(page)).toEqual(initial);
  await S.button(page, 'Deal the cards').click();
  await S.button(page, 'Start new game').click();
  await expect(page).toHaveURL(/\/game$/);
  const fresh = (await S.read(page)).state;
  expect(fresh.players[0].name).toBe('New player');
  expect(fresh.players.every((p) => p.hand.length === 7 && p.score === 0 && !p.eliminated)).toBe(true);
});

test('card buttons support keyboard focus, Enter and Space selection without a duplicate play', async ({ page }) => {
  const initial = await S.load(page, { hands: [['6S', '5S', 'JC', '7H'], ['3D', '4D']] });
  const card = S.cardButton(page, S.card('6S'));
  await card.focus();
  await expect(card).toBeFocused();
  await card.press('Enter');
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(S.playButton(page, S.card('6S'))).toBeEnabled();
  expect(await S.read(page)).toEqual(initial);
  await card.press('Space');
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  expect(await S.read(page)).toEqual(initial);
  const other = S.cardButton(page, S.card('5S'));
  await other.focus();
  await other.press('Enter');
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toHaveAttribute('aria-pressed', 'false');
  await S.clickFrozen(page, S.playButton(page, S.card('5S')));
  const moved = await S.changed(page, initial.version);
  expect(moved.version).toBe(initial.version + 1);
  expect(moved.state.players[0].hand).toHaveLength(3);
});

test('setup small text has readable contrast on the rendered input background', async ({ page }) => {
  await page.goto('/');
  await S.button(page, 'Play vs Bots').click();
  const counter = page.getByText('0/14', { exact: true });
  const ratio = await counter.evaluate((el) => {
    const parse = (s) => s.match(/[\d.]+/g).map(Number);
    let bg = [7, 10, 22];
    const chain = []; for (let p = el; p; p = p.parentElement) chain.unshift(p);
    for (const p of chain) {
      const c = parse(getComputedStyle(p).backgroundColor); const a = c[3] ?? 1;
      bg = bg.map((v, i) => c[i] * a + v * (1 - a));
    }
    const luminance = (rgb) => rgb.map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const values = [luminance(parse(getComputedStyle(el).color)), luminance(bg)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('pause keyboard focus stays in the dialog, Escape resumes, and focus returns to Pause', async ({ page }) => {
  await S.load(page, { hands: [['6S', 'JC'], ['3D', '4D']] }, false);
  const pause = S.button(page, 'Game menu');
  await pause.focus();
  await pause.press('Enter');
  await S.button(page, 'Resume').click({ trial: true });
  await S.button(page, 'Resume').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(S.button(page, 'Return to Home')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(S.button(page, 'Resume')).toBeFocused();
  await expect(S.button(page, 'Draw')).toHaveCount(0); // Background must be inert to assistive technology.
  await page.keyboard.press('Escape');
  await expect(page.getByText('Paused', { exact: true })).toHaveCount(0);
  await expect(pause).toBeFocused();
  await expect(S.button(page, 'Draw')).toBeVisible();
});

test('short-height Jack sheet scrolls to every suit, all values and cancellation without clipping', async ({ page }) => {
  await S.load(page, { hands: [['JC', '6S'], ['3D', '4D']] }, false);
  await S.openJackLive(page);
  await page.setViewportSize({ width: 375, height: 360 });
  await inside(page, page.getByText('Call a suit or value', { exact: true }));
  await inside(page, S.button(page, 'Call Spades'));
  await S.button(page, 'Call Diamonds').scrollIntoViewIfNeeded();
  await inside(page, S.button(page, 'Call Diamonds'));
  for (const rank of RANKS) {
    await S.button(page, `Call value ${rank}`).scrollIntoViewIfNeeded();
    await inside(page, S.button(page, `Call value ${rank}`));
  }
  await S.button(page, 'Keep my Jack').scrollIntoViewIfNeeded();
  await inside(page, S.button(page, 'Keep my Jack'));
  await S.button(page, 'Keep my Jack').click();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
});
