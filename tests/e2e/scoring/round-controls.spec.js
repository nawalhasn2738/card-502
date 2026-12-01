const { test, expect } = require('../fixtures/test');
const S = require('../helpers/special');

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`round completion controls stay exposed with six players at ${viewport.width}x${viewport.height}`, async ({ page, diagnostics }, info) => {
    await page.setViewportSize(viewport);
    await S.load(page, { hands: [['7H', '3D'], ['4C'], ['5D'], ['6C'], ['9D'], ['10C']] });
    const ended = await S.play(page, '7H');
    expect(ended.state.phase).toBe('roundOver');
    await page.clock.runFor(800);
    for (const label of ['Game menu', 'Next Round', 'See round results']) {
      const control = S.button(page, label).filter({ visible: true }).last();
      const box = await control.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(await control.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
    }
    await info.attach('round-over-controls', { body: await page.screenshot(), contentType: 'image/png' });
    await S.clickFrozen(page, S.button(page, 'Next Round'));
    const fresh = await S.changed(page, ended.version);
    expect([fresh.state.round, fresh.state.phase]).toEqual([2, 'playing']);
    expect(fresh.state.players.map((p) => p.score)).toEqual(ended.state.players.map((p) => p.score));
    expect(fresh.state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(diagnostics.pageErrors).toEqual([]);
  });
}
