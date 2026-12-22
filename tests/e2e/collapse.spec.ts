import { expect, test } from '@playwright/test';

test('weak buildings break apart, fall and stay down; scrubbing back restores them', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const lab = <T>(f: (l: any) => T) => page.evaluate(`(${f.toString()})(window.lab)`) as Promise<T>;
  await page.waitForFunction('window.lab && !window.lab.debris.busy && window.lab.debris.firstStep < Infinity', undefined, { timeout: 30000 });
  await lab((l) => l.pause());
  const first = await lab((l) => l.debris.firstStep);
  console.log('first piece at step', first);
  for (const t of [9, 10.5, 12, 13, 14, 16, 19, 30]) {
    await page.evaluate(`window.lab.seek(${t} / 40)`);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `test-results/shots/fall-${t}.png` });
  }
  await expect(page.getByText('Yıkıldı', { exact: true }).first()).toBeVisible();
  await page.evaluate('window.lab.seek(0.02)');
  await page.waitForTimeout(350);
  await expect(page.getByText('Yıkıldı', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/shots/fall-restored.png' });
  expect(errors).toEqual([]);
});

test('close views of the fall, and frame rate while two buildings collapse', async ({ page }) => {
  await page.goto('/');
  const ready = () => page.waitForFunction('window.lab && !window.lab.debris.busy && window.lab.debris.firstStep < Infinity', undefined, { timeout: 30000 });
  await ready();
  const shot = async (name: string, t: number, from: number[], to: number[]) => {
    await page.evaluate(`window.lab.pause(); window.lab.look(${JSON.stringify(from)}, ${JSON.stringify(to)}); window.lab.seek(${t} / 40)`);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `test-results/shots/close-${name}.png` });
  };
  await shot('street', 13.2, [10, 3, 34], [32, 22, 0]);
  await shot('back', 14.2, [75, 30, -45], [36, 14, 4]);
  await shot('rubble', 30, [22, 9, 30], [38, 2, 4]);
  await shot('panels', 11, [-20, 8, 24], [-39, 16, 5]);
  await page.evaluate('window.lab.look([17, 50, 124], [3, 20, 0]); window.lab.seek(9 / 40); window.lab.play()');
  let low = Infinity;
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(600); if (i > 1) low = Math.min(low, await page.evaluate('window.lab.stats.fps') as number); }
  console.log('lowest fps while collapsing', low);
  expect(low).toBeGreaterThan(50);
});

test('40 floors collapse too', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction('window.lab && !window.lab.debris.busy && window.lab.debris.firstStep < Infinity', undefined, { timeout: 30000 });
  await page.locator('input[name=floors]').fill('40');
  const t0 = Date.now();
  await page.waitForFunction('window.lab.debris.busy', undefined, { timeout: 5000 });
  await page.waitForFunction('!window.lab.debris.busy', undefined, { timeout: 40000 });
  console.log('40-floor bake ms', Date.now() - t0);
  await page.getByRole('button', { name: 'Genel' }).click();
  await page.waitForTimeout(1500);
  for (const t of [18, 20, 22, 32]) {
    await page.evaluate(`window.lab.pause(); window.lab.seek(${t} / 40)`);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `test-results/shots/tall-fall-${t}.png` });
  }
});
