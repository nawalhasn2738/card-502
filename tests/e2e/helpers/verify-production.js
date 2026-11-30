// Run after: npx expo export --platform web --output-dir dist-e2e-production
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');

async function verifyProduction() {
  const root = path.resolve('dist-e2e-production');
  assert.ok(fs.existsSync(path.join(root, 'index.html')), 'Export the production web app first');
  const out = path.resolve('tests/e2e/artifacts/production');
  fs.mkdirSync(out, { recursive: true });
  const mime = { '.js': 'application/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css' };
  const server = http.createServer((req, res) => {
    let file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chromium' });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    const consoleErrors = [];
    const failedRequests = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('requestfailed', (request) => failedRequests.push(request.url()));
    page.on('response', (response) => { if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`); });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('button', { name: 'Play vs Bots', exact: true }).waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => typeof window.__CARD502_TEST__), 'undefined');
    assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(out, 'home-without-test-observer.png') });
    const excluded = page.getByRole('button', { name: /multiplayer|voice|chat|how to play|debug/i });
    assert.equal(await excluded.count(), 0);
    await page.goto(`http://127.0.0.1:${server.address().port}/debug`);
    await page.waitForURL(/\/$/);
    await page.getByRole('button', { name: 'Play vs Bots', exact: true }).click();
    await page.getByRole('textbox', { name: 'Your name' }).fill('Production QA');
    await page.getByRole('button', { name: 'Deal the cards', exact: true }).click();
    await page.waitForURL(/\/game$/);
    assert.equal(await excluded.count(), 0);
    assert.equal(await page.evaluate(() => typeof window.__CARD502_TEST__), 'undefined');
    assert.deepEqual(errors, []);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(failedRequests, []);
    await page.screenshot({ path: path.join(out, 'phase5-production-game.png') });
    fs.writeFileSync(path.join(out, 'verification.json'), JSON.stringify({ homeRendered: true, testObserver: 'undefined', debugRedirected: true, excludedFeatureButtons: 0, setupAndGameRendered: true, pageErrors: errors, consoleErrors, failedRequests }, null, 2));
    console.log('Production Home/setup/game render; debug redirects Home, with no test observer or excluded feature buttons.');
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
verifyProduction().catch((error) => { console.error(error); process.exitCode = 1; });
