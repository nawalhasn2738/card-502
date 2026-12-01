const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');

const viewports = [[320, 568], [375, 812], [430, 932], [768, 1024], [1365, 900]];
test.afterEach(async ({ diagnostics }) => {
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((e) => e.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

for (const [width, height] of viewports) test(`visual audit ${width}x${height}: complete screen and dialog inventory`, async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width, height });
  const metrics = [];
  async function capture(name) {
    // Wait for finite CSS entrances, while allowing intentional looping effects.
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((animation) =>
      animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity).length)).toBe(0);
    // Record geometry without hiding overflowing content or changing the app.
    const geometry = await page.evaluate(() => ({
      width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth,
      buttons: [...document.querySelectorAll('[role="button"],input')].filter((el) => el.checkVisibility()).map((el) => {
        const r = el.getBoundingClientRect();
        return { name: el.getAttribute('aria-label') || el.textContent, x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    }));
    metrics.push({ screen: name, ...geometry });
    await info.attach(`${name}-geometry`, { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
    await info.attach(name, { path: info.outputPath(`${name}.png`), contentType: 'image/png' });
    expect(geometry.documentWidth, `${name} has horizontal overflow`).toBeLessThanOrEqual(width);
    const essential = ({ home: ['Play vs Bots'], setup: ['Deal the cards'],
      'setup-validation': ['Deal the cards'], 'setup-reduced-height': ['Your name', 'Deal the cards'],
      'game-six-players': ['Draw', 'Play', 'Game menu'], 'game-selected-card': ['Draw', 'Play 6\u2660'],
      pause: ['Resume', 'Restart game', 'Return to Home'], 'restart-confirmation': ['Restart', 'Cancel'],
      'jack-suit-selector': ['Call Spades', 'Call Hearts'],
      'jack-value-selector': ['Call value K', 'Keep my Jack'],
      'round-end-six-players': ['Next Round', 'See round results'],
      results: ['Next Round'], 'game-over': ['Play again', 'Home', 'Players'] })[name] || [];
    for (const label of essential) {
      const controls = geometry.buttons.filter((b) => b.name === label);
      expect(controls, `${name}: missing ${label}`).toHaveLength(1);
      const r = controls[0];
      expect(r.x, `${name}: ${label} left`).toBeGreaterThanOrEqual(0);
      expect(r.y, `${name}: ${label} top`).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width, `${name}: ${label} right`).toBeLessThanOrEqual(width + 1);
      expect(r.y + r.height, `${name}: ${label} bottom`).toBeLessThanOrEqual(geometry.height + 1);
      expect(r.height, `${name}: ${label} touch height`).toBeGreaterThanOrEqual(44);
    }
  }
  await page.goto('/');
  await S.button(page, 'Play vs Bots').click({ trial: true });
  await capture('home');
  await S.button(page, 'Play vs Bots').click();
  await S.button(page, 'Deal the cards').click({ trial: true });
  await capture('setup');
  await S.button(page, 'Deal the cards').click();
  await expect(page.getByRole('alert')).toHaveText('Please enter your name.');
  await capture('setup-validation');
  const input = page.getByRole('textbox', { name: 'Your name' });
  await input.fill('FourteenChars!');
  await expect(page.getByText('14/14', { exact: true })).toBeVisible();
  await page.setViewportSize({ width, height: Math.min(height, 360) });
  await input.focus();
  await capture('setup-reduced-height');
  await page.setViewportSize({ width, height });
  const options = { hands: [['6S', 'JC', '7H', '5D', '4D', '10C', '9H'], ['3C', '4C'], ['3D', '5C'], ['8D', '6C'], ['9C', 'QD'], ['KD', 'AD']] };
  await S.load(page, options);
  await capture('game-six-players');
  await S.tap(page, S.card('6S'), true);
  await page.clock.runFor(500);
  await expect(S.cardButton(page, S.card('6S'))).toHaveAttribute('aria-label', /selected/);
  await capture('game-selected-card');
  await page.clock.resume();
  await S.button(page, 'Game menu').click();
  await S.button(page, 'Resume').click({ trial: true });
  await capture('pause');
  await S.button(page, 'Restart game').click();
  await S.button(page, 'Cancel').click({ trial: true });
  await capture('restart-confirmation');
  await S.button(page, 'Cancel').click();
  await S.openJackLive(page);
  await S.button(page, 'Call Hearts').click({ trial: true });
  await capture('jack-suit-selector');
  await S.button(page, 'Call value K').scrollIntoViewIfNeeded();
  await S.button(page, 'Keep my Jack').scrollIntoViewIfNeeded();
  await capture('jack-value-selector');
  await S.button(page, 'Keep my Jack').click();
  await expect(page.getByText('Call a suit or value', { exact: true })).toHaveCount(0);
  await S.freeze(page);
  await S.play(page, '7H');
  await capture('round-end-six-players');
  await page.clock.resume();
  await S.button(page, 'See round results').click();
  await expect(page).toHaveURL(/\/results$/);
  await S.button(page, 'Next Round').click({ trial: true });
  const ended = (await S.read(page)).state;
  for (const p of ended.players) {
    const row = page.getByText(p.isBot ? p.name : `${p.name} (you)`, { exact: true }).filter({ visible: true })
      .locator('xpath=ancestor::div[.//*[normalize-space(.) = "/ 502"]][1]');
    await expect(row.getByText(`${p.score} / 502`, { exact: true })).toHaveText(`${p.score} / 502`);
  }
  await capture('results');
  await S.load(page, { hands: [['6S'], ['3D']], scores: [0, 497] });
  await S.play(page, '6S');
  await page.clock.resume();
  await S.button(page, 'Game Over - final standings').click();
  await S.button(page, 'Play again').click({ trial: true });
  await expect(page.getByText('GAME OVER · 1 ROUND', { exact: true })).toBeVisible();
  await capture('game-over');
  await info.attach('viewport-screen-geometry', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
});
