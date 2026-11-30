const { test, expect } = require('../fixtures/test');
const defaults = ['Nova', 'Blitz', 'Echo', 'Pixel', 'Atlas'];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const input = (page) => page.getByRole('textbox', { name: 'Your name', exact: true });
const caption = (page, bots) => page.getByText(`${bots === 1 ? 'bot' : 'bots'} \u00b7 ${bots + 1} players`, { exact: true });

async function openSetup(page) {
  await page.goto('/');
  await button(page, 'Play vs Bots').click();
  await expect(page).toHaveURL(/\/setup$/);
  await expect(input(page)).toBeEditable();
}
async function chooseBots(page, bots) {
  let current = 2;
  while (current !== bots) {
    await button(page, current < bots ? 'More bots' : 'Fewer bots').click();
    current += current < bots ? 1 : -1;
    await expect(caption(page, current)).toBeVisible();
  }
}
async function expectGame(page, name, names = defaults.slice(0, 2)) {
  await expect(page).toHaveURL(/\/game$/);
  await expect(button(page, 'Game menu')).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toHaveCount(1);
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText(name, { exact: true }).locator('..').getByText('YOUR TURN', { exact: true })).toBeVisible();
  for (const bot of names) {
    await expect(page.getByText(bot, { exact: true })).toHaveCount(1);
    await expect(page.getByText(bot, { exact: true })).toBeVisible();
  }
  for (const absent of defaults.filter((bot) => !names.includes(bot) && bot !== name)) {
    await expect(page.getByText(absent, { exact: true })).toHaveCount(0);
  }
  // The rendered "in play" chip contains only the count and caption.
  await expect(page.getByText('in play', { exact: true }).locator('..')).toHaveText(`${names.length + 1}in play`);
}

test.beforeEach(async ({ page }) => { await openSetup(page); });
test.afterEach(async ({ diagnostics }) => {
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((entry) => entry.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});

test('1: setup displays input, counter, bot controls and deal action', async ({ page }) => {
  await expect(page.getByText('New game', { exact: true })).toBeVisible();
  await expect(input(page)).toHaveValue('');
  await expect(page.getByText('0/14', { exact: true })).toBeVisible();
  await expect(caption(page, 2)).toBeVisible();
  for (const name of ['Fewer bots', 'More bots', 'Deal the cards']) await expect(button(page, name)).toBeVisible();
});
for (const [id, value] of [['2: empty', ''], ['3: whitespace-only', '     ']]) {
  test(`${id} name cannot initialize a game`, async ({ page }) => {
    await input(page).fill(value);
    await button(page, 'Deal the cards').click();
    await expect(page.getByRole('alert')).toHaveText('Please enter your name.');
    await expect(page).toHaveURL(/\/setup$/);
    await expect(button(page, 'Game menu')).toHaveCount(0);
    await button(page, 'Back').click();
    await expect(button(page, 'Play vs Bots')).toBeVisible();
    await expect(button(page, 'Continue game')).toHaveCount(0);
  });
}
test('4: valid custom name is trimmed and retained as the human name', async ({ page }) => {
  await input(page).fill('  Ada Quinn  ');
  await button(page, 'Deal the cards').click();
  await expectGame(page, 'Ada Quinn');
});
test('5: exactly 14 characters are accepted and retained', async ({ page }) => {
  await input(page).fill('ABCDEFGHIJKLMN');
  await expect(input(page)).toHaveValue('ABCDEFGHIJKLMN');
  await expect(page.getByText('14/14', { exact: true })).toBeVisible();
  await button(page, 'Deal the cards').click();
  await expectGame(page, 'ABCDEFGHIJKLMN');
});
test('6: overlong paste and further typing cannot exceed 14 characters', async ({ page }) => {
  await input(page).fill('ABCDEFGHIJKLMNOPQRST');
  await expect(input(page)).toHaveValue('ABCDEFGHIJKLMN');
  await expect(page.getByText('14/14', { exact: true })).toBeVisible();
  await input(page).press('End');
  await input(page).pressSequentially('XYZ');
  await expect(input(page)).toHaveValue('ABCDEFGHIJKLMN');
  await expect(page.getByText('14/14', { exact: true })).toBeVisible();
});
for (const bots of [1, 2, 3, 4, 5]) {
  test(`7: ${bots} bots yields exactly ${bots + 1} initialized players`, async ({ page }) => {
    await chooseBots(page, bots);
    await expect(caption(page, bots)).toBeVisible();
    // Selected count is a visible number next to the caption, not radio options.
    await expect(caption(page, bots).locator('..').getByText(String(bots), { exact: true })).toBeVisible();
    for (const name of defaults.slice(0, bots)) await expect(page.getByText(name, { exact: true })).toBeVisible();
    await input(page).fill('QA Human');
    await button(page, 'Deal the cards').click();
    await expectGame(page, 'QA Human', defaults.slice(0, bots));
  });
}
test('8: count boundaries disable controls and reject keyboard activation', async ({ page }) => {
  await chooseBots(page, 1);
  await expect(button(page, 'Fewer bots')).toBeDisabled();
  await button(page, 'Fewer bots').press('Enter');
  await expect(caption(page, 1)).toBeVisible();
  for (let count = 2; count <= 5; count++) {
    await button(page, 'More bots').click();
    await expect(caption(page, count)).toBeVisible();
  }
  await expect(button(page, 'More bots')).toBeDisabled();
  await button(page, 'More bots').press('Enter');
  await expect(caption(page, 5)).toBeVisible();
  await input(page).fill('Boundary');
  await button(page, 'Deal the cards').click();
  await expectGame(page, 'Boundary', defaults);
});
test('9: rapid repeated submission produces one game navigation and unique seats', async ({ page }) => {
  const navigations = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame() && new URL(frame.url()).pathname === '/game') navigations.push(frame.url());
  });
  await input(page).fill('Quick Deal');
  await button(page, 'Deal the cards').dblclick({ delay: 0 });
  await expectGame(page, 'Quick Deal');
  expect(navigations).toHaveLength(1);
  await button(page, 'Game menu').click();
  await button(page, 'Return to Home').click();
  await expect(button(page, 'Continue game')).toBeVisible();
  await button(page, 'Continue game').click();
  await expectGame(page, 'Quick Deal');
  await expect(page.getByText('Replace the current game?', { exact: true })).toHaveCount(0);
});
test('10: back to Home then re-entry clears stale setup errors and remains usable', async ({ page }) => {
  await input(page).fill('   ');
  await button(page, 'Deal the cards').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await chooseBots(page, 5);
  await button(page, 'Back').click();
  await expect(button(page, 'Play vs Bots')).toBeVisible();
  await button(page, 'Play vs Bots').click();
  await expect(input(page)).toHaveValue('');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('0/14', { exact: true })).toBeVisible();
  await expect(caption(page, 2)).toBeVisible();
  await input(page).fill('Fresh Setup');
  await button(page, 'Deal the cards').click();
  await expectGame(page, 'Fresh Setup');
});
test('human named Nova retains the name while bots use remaining default names', async ({ page }) => {
  await chooseBots(page, 5);
  await input(page).fill('Nova');
  await button(page, 'Deal the cards').click();
  await expectGame(page, 'Nova', ['Blitz', 'Echo', 'Pixel', 'Atlas', 'Orion']);
});
