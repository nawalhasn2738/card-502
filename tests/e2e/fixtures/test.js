const { test: base, expect } = require('@playwright/test');

const test = base.extend({
  diagnostics: [async ({ page }, provideDiagnostics, testInfo) => {
    const events = { console: [], pageErrors: [], failedRequests: [], httpErrors: [] };
    const consoleMessage = (message) => events.console.push({ level: message.type(), text: message.text() });
    const pageError = (error) => events.pageErrors.push(error.message);
    const requestFailed = (request) => events.failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
    const response = (res) => { if (res.status() >= 400) events.httpErrors.push({ url: res.url(), status: res.status() }); };
    page.on('console', consoleMessage);
    page.on('pageerror', pageError);
    page.on('requestfailed', requestFailed);
    page.on('response', response);
    try {
      await provideDiagnostics(events);
    } finally {
      await testInfo.attach('browser-diagnostics', { body: JSON.stringify(events, null, 2), contentType: 'application/json' });
      if (!page.isClosed()) {
        await testInfo.attach('rendered-accessibility-tree', { body: await page.locator('body').ariaSnapshot(), contentType: 'text/plain' });
      }
      page.off('console', consoleMessage);
      page.off('pageerror', pageError);
      page.off('requestfailed', requestFailed);
      page.off('response', response);
    }
  }, { auto: true }],
});
module.exports = { test, expect };
