import { expect, test, type Page } from '@playwright/test';

const OUT = 'test-results/shots';
let errors: string[];
const lab = <T>(page: Page, f: (l: any) => T) => page.evaluate(`(${f.toString()})(window.lab)`) as Promise<T>;
const set = (page: Page, name: string, value: string) => page.locator(`input[name=${name}]`).fill(value);

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
});
test.afterEach(() => expect(errors).toEqual([]));

test('plays, pauses, scrubs and replays', async ({ page }) => {
  await set(page, 'pga', '0.4');
  await page.waitForTimeout(3500);
  const drift = page.locator('.card').first().locator('.metric b').first();
  await expect(drift).not.toHaveText('%0,00');
  await page.getByRole('button', { name: 'Duraklat' }).click();
  await expect(page.getByRole('button', { name: 'Oynat' })).toBeVisible();
  const chart = page.locator('#chart'), box = (await chart.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.8, box.y + 40);
  await expect.poll(async () => Number(await chart.getAttribute('aria-valuenow'))).toBeGreaterThan(30);
  await expect(page.locator('.state').first()).not.toHaveText('Yıkıldı');
  await page.getByRole('button', { name: 'Baştan başlat' }).click();
  await expect.poll(async () => Number(await chart.getAttribute('aria-valuenow'))).toBeLessThan(3);
});

test('40 floors, strong soft-soil shaking, frame view and stress colours', async ({ page }) => {
  await set(page, 'floors', '40');
  await set(page, 'pga', '0.7');
  await page.locator('select[name=soil]').selectOption('soft');
  await lab(page, (l) => { l.pause(); l.seek(0.42); });
  await expect(page.locator('.state').first()).toHaveText('Yıkıldı');
  await page.getByRole('button', { name: 'Genel' }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/tall.png` });
  await page.getByRole('button', { name: 'İskelet' }).click();
  await page.getByLabel('Kolon ve kiriş zorlanması').check();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/frame.png` });
  await page.getByRole('button', { name: 'Dış cephe' }).click();
  await page.locator('select[name=soil]').selectOption('firm');
  await set(page, 'pga', '0.4');
  await lab(page, (l) => { l.look([-32, 12, 26], [-38, 11, 4]); l.seek(0.42); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/cracks.png` });
});

test('mouse orbits and zooms, and the section sliders open the rooms', async ({ page }) => {
  await page.waitForTimeout(600);
  const before = await page.screenshot({ path: `${OUT}/start.png` });
  await page.mouse.move(800, 400);
  await page.mouse.down();
  await page.mouse.move(1000, 360, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -900);
  await page.waitForTimeout(900);
  expect((await page.screenshot({ path: `${OUT}/orbit.png` })).equals(before)).toBe(false);
  await set(page, 'width', '-7');
  await set(page, 'depth', '2.6');
  await page.getByRole('button', { name: 'Odalar' }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/rooms.png` });
});

test('resonance shows the damper working, with sound on', async ({ page }) => {
  await page.locator('select[name=soil]').selectOption('resonance');
  await set(page, 'pga', '0.01');
  await set(page, 'duration', '40');
  await page.getByLabel('Ses').check();
  await lab(page, (l) => l.seek(0.55));
  const drift = async (i: number) => parseFloat((await page.locator('.card').nth(i).locator('.metric b').first().innerText()).replace('%', '').replace(',', '.'));
  await expect.poll(async () => (await drift(3)) / (await drift(0))).toBeLessThan(0.75);
  await page.getByRole('button', { name: 'Çatı' }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/roof.png` });
});

test.describe('retina', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 1728, height: 1000 } });
  test('stays above 50 fps while playing', async ({ page }) => {
    await page.waitForTimeout(4500);
    const fps = await lab(page, (l) => l.stats.fps as number);
    console.log('fps', fps);
    expect(fps).toBeGreaterThan(50);
  });
});
