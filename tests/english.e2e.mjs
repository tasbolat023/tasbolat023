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
await new Promise((r) => server.listen(8799, r));
const URL_ = 'http://localhost:8799/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const c = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' }); const d = await c.newPage(); d.setDefaultTimeout(8000); const errs = []; d.on('pageerror', (e) => errs.push(e.message));
const all = () => d.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const r = o.result.transaction('records').objectStore('records').getAll(); r.onsuccess = () => res(r.result.filter((x) => !x.deleted).map((x) => ({ kind: x.kind, ...x.data }))); }; }));
const dlg = () => d.locator('[role=dialog]');
// бұрынғы басқа мақсат өзгермеуі керек
await d.goto(URL_ + '#/goals'); await d.click('button:has-text("Жылдық мақсат қосу")'); await d.fill('#g-title', 'Басқа мақсат'); await d.click('button:text-is("Сақтау")');
const before = JSON.stringify((await all()).find((x) => x.title === 'Басқа мақсат'));
await d.click('button:has-text("English 2027 дайын жоспары")'); await d.click('button.primary:text-is("Қосу")'); await d.waitForTimeout(500);
let r = await all(); const n = (l) => r.filter((x) => x.kind === 'goal' && x.plan === 'english2027' && x.level === l).length;
assert.deepEqual(['year', 'quarter', 'month', 'week'].map(n), [1, 4, 12, 0]); assert.equal(await d.locator('button:has-text("English 2027 дайын жоспары")').count(), 0);
await d.click('[data-card]:has-text("English 2027")'); await dlg().locator('button:has-text("Апта қосу: 04.01–10.01")').click(); await d.waitForTimeout(500);
r = await all(); const tasks = r.filter((x) => x.kind === 'task');
assert.equal(tasks.length, 15); const sum = (s) => tasks.filter((t) => t.skill === s).reduce((a, t) => a + t.minutes, 0);
assert.deepEqual(['listening', 'speaking', 'vocabulary', 'grammar', 'review'].map(sum), [60, 90, 30, 15, 15]);
assert.equal(await dlg().locator('button:has-text("Апта қосу: 11.01–17.01")').count(), 1);
await dlg().locator('button.row:has-text("English апта")').first().click(); await d.waitForSelector('[role=dialog] >> text=Апталық мақсат ·');
await dlg().locator('input[type=checkbox][aria-label="Listening · 12 мин"]').first().click(); await dlg().locator('[aria-label="Нақты минут: Speaking · 15 мин"]').first().fill('20'); await d.waitForTimeout(400);
assert.match(await d.locator('[data-time]').innerText(), /нақты 32 мин \/ жоспар 3 сағ 30 мин[\s\S]*Listening\s*нақты 12 мин \/ жоспар 1 сағ[\s\S]*Speaking\s*нақты 20 мин \/ жоспар 1 сағ 30 мин/);
await d.locator('[data-time]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await d.screenshot({ path: '/tmp/en-week.png' });
await d.goto(URL_ + '#/goals'); await d.click('[data-card]:has-text("English 2027")'); await d.fill('#test-min', '3'); await d.fill('#test-note', 'сынақ'); await dlg().locator('button:text-is("Тестті сақтау")').click(); await d.reload(); await d.waitForSelector('[data-test]');
assert.match(await d.locator('[data-test]').innerText(), /3 мин · сынақ/);
await d.screenshot({ path: '/tmp/en-year.png' });
assert.equal(JSON.stringify((await all()).find((x) => x.title === 'Басқа мақсат')), before);
await dlg().locator('button:has-text("English жоспарын өшіру")').click(); await dlg().locator('button:has-text("Растау")').click(); await d.waitForTimeout(600);
r = await all(); assert.equal(r.filter((x) => x.plan).length, 0); assert.equal(r.filter((x) => x.kind === 'task').length, 0); assert.equal(r.filter((x) => x.kind === 'goal').length, 1);
assert.equal(JSON.stringify(r.find((x) => x.title === 'Басқа мақсат')), before);
// бар жылдық мақсаттың астына қосып, өшіргенде сол мақсат қалады
await d.goto(URL_ + '#/goals'); await d.click('button:has-text("English 2027 дайын жоспары")'); await d.selectOption('#en-year', { label: 'Басқа мақсат' }); await d.click('button.primary:text-is("Қосу")');
await d.click('[data-card]:has-text("Басқа мақсат")'); await dlg().locator('button:has-text("English жоспарын өшіру")').click(); await dlg().locator('button:has-text("Растау")').click(); await d.waitForTimeout(600);
r = await all(); assert.deepEqual(r.filter((x) => x.kind === 'goal').map((x) => [x.title, x.plan]), [['Басқа мақсат', '']]);
assert.deepEqual(errs, []); console.log('✓ English 2027: иерархия, 210 минут, нақты уақыт, тест тарихы, басқа мақсат өзгермеді');
await browser.close(); server.close();
