const { test, expect } = require('../fixtures/test');
const { captureScreen } = require('../helpers/artifacts');

test('Home opens player setup with an editable named input', async ({ page, diagnostics }, testInfo) => {
  await page.goto('/');
  const play = page.getByRole('button', { name: 'Play vs Bots', exact: true });
  await expect(play).toBeVisible();
  await captureScreen(page, testInfo, 'home');
  await play.click();
  await expect(page).toHaveURL(/\/setup$/);
  const name = page.getByRole('textbox', { name: 'Your name', exact: true });
  await expect(name).toBeVisible();
  await expect(name).toBeEditable();
  await expect(name).toHaveAttribute('maxlength', '14');
  await name.fill('Browser Tester');
  await expect(name).toHaveValue('Browser Tester');
  await expect(page.getByText('14/14', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fewer bots', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'More bots', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Deal the cards', exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'setup');
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((entry) => entry.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});


test('game screen can be inspected after a valid setup', async ({ page, diagnostics }, testInfo) => {
  await page.goto('/setup');
  await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Browser Tester');
  await page.getByRole('button', { name: 'Deal the cards', exact: true }).click();
  await expect(page).toHaveURL(/\/game$/);
  await expect(page.getByRole('button', { name: 'Game menu', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'game');
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.console.filter((entry) => entry.level === 'error')).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.httpErrors).toEqual([]);
});
