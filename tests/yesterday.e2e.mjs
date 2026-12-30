// Kaizen: кешегі рефлексия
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
await new Promise((r) => server.listen(8803, r));
const URL_ = 'http://localhost:8803/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL_ + '#/'); await p.waitForSelector('#today-new');
const d = (n) => new Date(Date.now() + 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
await p.evaluate(async (day) => { const fields = {}; for (let i = 1; i <= 8; i++) fields['q' + i] = `Сынақ жауабы ${i}. Бұл толық көрінуін тексеруге арналған мәтін.`; await new Promise((ok) => { const r = indexedDB.open('tasbolat-os'); r.onsuccess = () => { const t = r.result.transaction('records', 'readwrite'); t.objectStore('records').put({ id: 'reflect:' + day, kind: 'reflect', data: { date: day, fields, done: true, doneAt: '', add: [], drop: [] }, deleted: false, updatedAt: Date.now(), dirty: true }); t.oncomplete = ok; }; }); }, d(-1));
await p.reload(); await p.waitForSelector('#today-new');
// жаза бастағанда карточка экранда қалады және өрісті жаппайды
async function check(shot) {
  const card = p.locator('[data-yesterday]');
  await card.waitFor();
  for (let i = 1; i <= 8; i++) assert.ok((await card.innerText()).includes(`Сынақ жауабы ${i}.`));
  const area = p.locator('main textarea').first();
  await area.click(); await p.waitForTimeout(400); await area.fill('жазып жатырмын');
  const c = await card.boundingBox(), a = await area.boundingBox(), h = await p.evaluate(() => innerHeight);
  assert.ok(c.y >= 0 && c.y < h * 0.3, 'карточка үстінде: ' + c.y);
  assert.ok(a.y >= c.y + c.height && a.y + a.height <= h - 60, `өріс көрінеді: ${a.y} ${c.y + c.height} ${h}`);
  await p.screenshot({ path: SHOTS + '/' + shot });
  await p.click('button:has-text("Толық ашу")'); await p.waitForTimeout(300);
  assert.equal(await p.locator('button:has-text("Толық ашу")').count(), 0);
}
await p.goto(URL_ + '#/kaizen'); await p.click('button:has-text("Сессияны бастау")'); await p.waitForTimeout(500);
if (!(await p.locator('[data-yesterday]').count())) { await p.locator('main button', { hasText: /Проблема/ }).first().click(); await p.waitForTimeout(500); }
console.log(await p.evaluate(() => location.hash));
await check('yesterday-write.png');
await p.goto(URL_ + '#/kaizen'); await p.click('button:has-text("Сессияны бастау")'); await p.waitForTimeout(400);
await p.goto(URL_ + '#/kaizen/improve/' + d(0)); await p.waitForTimeout(500); console.log(await p.locator('h1').innerText());
await check('yesterday-opt.png');
assert.deepEqual(errs, []); console.log('✓ yesterday'); await browser.close(); server.close();
