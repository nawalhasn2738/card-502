async function captureScreen(page, testInfo, name) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { path, contentType: 'image/png' });
  await testInfo.attach(`${name}-controls`, {
    body: await page.locator('body').ariaSnapshot(), contentType: 'text/plain',
  });
}
module.exports = { captureScreen };
