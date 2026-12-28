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
await new Promise((r) => server.listen(8801, r));
const URL_ = 'http://localhost:8801/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const c = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' }); const d = await c.newPage(); d.setDefaultTimeout(8000); const errs = []; d.on('pageerror', (e) => errs.push(e.message));
const all = () => d.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const r = o.result.transaction('records').objectStore('records').getAll(); r.onsuccess = () => res(r.result.filter((x) => !x.deleted).map((x) => ({ kind: x.kind, ...x.data }))); }; }));
const dlg = () => d.locator('[role=dialog]');
await d.goto(URL_ + '#/goals'); await d.click('button:has-text("Турник 2027 дайын жоспары")'); await d.click('button.primary:text-is("Қосу")'); await d.waitForTimeout(500);
let r = await all(); const n = (l) => r.filter((x) => x.kind === 'goal' && x.plan === 'turnik2027' && x.level === l).length;
assert.deepEqual(['year', 'quarter', 'month', 'week'].map(n), [1, 4, 12, 0]);
await d.click('[data-card]:has-text("Турник 2027")'); await dlg().locator('button:has-text("Апта қосу: 04.01–10.01")').click(); await d.waitForTimeout(500);
r = await all(); assert.deepEqual(r.filter((x) => x.kind === 'task').map((t) => t.due).sort(), ['2027-01-05', '2027-01-08']);
assert.match(await d.locator('[data-advice]').innerText(), /бастапқы тест/);
const log = async (date, band, sets) => { await d.fill('#wo-date', date); await d.selectOption('#wo-band', band ? '1' : ''); await d.fill('#wo-sets', sets); await dlg().locator('button:text-is("Жаттығуды сақтау")').click(); await d.waitForTimeout(400); };
await log('2027-01-05', true, '5 5 5');
assert.match(await d.locator('[data-turnik]').innerText(), /таза тартылу\s*0[\s\S]*Резинкамен ең жоғары\s*5[\s\S]*Жалпы жаттығу\s*1/);
assert.match(await d.locator('[data-advice]').innerText(), /негатив/);
const pct = () => dlg().locator('b:text-matches("^\\\\d+%$")').first().innerText();
assert.equal(await pct(), '0%'); // резинкамен тартылу мақсатқа қосылмайды
await log('2027-01-08', false, '3, 2');
assert.equal(await pct(), '20%'); r = await all();
assert.equal(r.filter((x) => x.kind === 'task' && x.done).length, 2);
assert.equal(r.find((x) => x.level === 'month' && x.month === 1).current, 3); assert.equal(r.find((x) => x.level === 'month' && x.month === 2).current, 0); assert.equal(r.find((x) => x.level === 'quarter' && x.quarter === 1).current, 3);
await d.screenshot({ path: '/tmp/turnik-1.png' });
await d.locator('[data-turnik]').evaluate((e) => e.scrollIntoView({ block: 'start' })); await d.screenshot({ path: '/tmp/turnik-2.png' });
await d.reload(); await d.waitForSelector('[data-workout]'); assert.equal(await d.locator('[data-workout]').count(), 2);
await dlg().locator('button:has-text("Турник жоспарын өшіру")').click(); await dlg().locator('button:has-text("Растау")').click(); await d.waitForTimeout(600);
r = await all(); assert.equal(r.filter((x) => x.kind === 'goal').length, 0); assert.equal(r.filter((x) => x.kind === 'workout').length, 2);
assert.deepEqual(errs, []); console.log('✓ Турник 2027: иерархия, жаттығу тарихы, резинка бөлек, пайыз, өшіру');
await browser.close(); server.close();
