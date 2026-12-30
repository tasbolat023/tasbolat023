// Рефлексия: телефон экранында
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = req.url.split('?')[0].slice(1) || 'index.html';
  try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); }
});
await new Promise((r) => server.listen(8802, r));
const URL_ = 'http://localhost:8802/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block', colorScheme: 'dark', permissions: [] });
const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { navigator.clipboard.writeText = async (t) => { window.__c = t; }; });
await page.goto(URL_ + '#/'); await page.waitForSelector('#today-new');
await page.fill('#today-new', 'Подкаст тыңдау 10 минут\nЕсеп тапсыру'); await page.click('button:has-text("Қосу")');
assert.equal(await page.locator('[data-today]').count(), 2);
const first = page.locator('[data-today="Есеп тапсыру"]');
await first.locator('[aria-label="Комментарий"]').click(); await first.locator('textarea').fill('түске дейін'); await first.locator('[aria-label="Комментарий"]').click();
await first.locator('[aria-label="Пунктты көшіру"]').click(); assert.equal(await page.evaluate(() => window.__c), 'Есеп тапсыру\n   түске дейін');
await page.locator('[data-today="Подкаст тыңдау 10 минут"] input').check();
await page.click('button:has-text("Барлығын көшіру")'); assert.match(await page.evaluate(() => window.__c), /^Бүгін — .*\n1\. Есеп тапсыру\n   түске дейін\n2\. Подкаст тыңдау 10 минут ✅$/);
await page.reload(); await page.waitForSelector('text=түске дейін');
await page.screenshot({ path: '/tmp/s/today.png' });
assert.match(await page.locator('[data-done-head]').innerText(), /Орындалды \(1\)/);
const del = page.locator('[data-today="Есеп тапсыру"]');
await del.locator('[aria-label="Пунктты жою"]').click(); await del.locator('[aria-label="Растау: пунктты жою"]').click();
assert.equal(await page.locator('[data-today]').count(), 1);
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
assert.deepEqual(errors, []); console.log('✓ today');
await browser.close(); server.close();
