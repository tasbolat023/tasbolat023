// Фиксация дня (жасанды деректер)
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
await new Promise((r) => server.listen(8812, r));
const URL_ = 'http://localhost:8812/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
import { writeFileSync } from 'node:fs';
const p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.clock.setFixedTime(new Date('2026-12-30T08:00:00Z'));
await p.goto(URL_ + '#/archive'); await p.click('button:text-is("Жаңа заметка")'); await p.locator('textarea').first().fill('ескі сынақ заметка'); await p.waitForTimeout(1200);
// ескі заметка батырмасыз өзі көрінеді
await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-30"] >> text=ескі сынақ заметка');
await p.goto(URL_ + '#/reflect'); assert.equal(await p.inputValue('#fix'), 'ескі сынақ заметка');
assert.match(await p.locator('[data-panel]').innerText(), /Жоқ/);
await p.goto(URL_ + '#/reflect/d/2026-12-29'); await p.fill('#fix', 'жұмыста болдым'); await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-29"] >> text=жұмыста болдым');
assert.equal(await p.locator('[data-fix]').count(), 2); assert.deepEqual(await p.locator('[data-fix]').evaluateAll((l) => l.map((x) => x.dataset.fix)), ['2026-12-30', '2026-12-29'], 'соңғысы бірінші');
for (const t of ['Апталық', 'Жылдық', 'Айлық']) { await p.click(`main button:text-is("${t}")`); await p.waitForSelector('[data-fix="2026-12-30"]'); }
// іздеу барлық уақыттан; «Барлығы» жаңа айда да бос болмайды; мәзірде екінші «заметки» жоқ
await p.fill('[aria-label="Фиксациядан іздеу"]', 'ЖҰМЫСТА'); assert.deepEqual(await p.locator('[data-fix]').evaluateAll((l) => l.map((x) => x.dataset.fix)), ['2026-12-29']); await p.fill('[aria-label="Фиксациядан іздеу"]', 'жоқсөз'); await p.waitForSelector('text=Ештеңе табылмады.'); await p.fill('[aria-label="Фиксациядан іздеу"]', '');
await p.clock.setFixedTime(new Date('2027-01-01T08:00:00Z')); await p.reload(); await p.waitForSelector('[data-fix="2026-12-30"]'); assert.equal(await p.locator('[data-fix]').count(), 2); await p.screenshot({ path: SHOTS + '/fix-all.png' }); await p.click('main button:text-is("Айлық")'); await p.waitForSelector('text=Бұл кезеңде фиксация жоқ'); await p.clock.setFixedTime(new Date('2026-12-30T08:00:00Z')); await p.reload(); assert.equal(await p.locator('text=Жалпы заметки').count(), 0);
// өшірілген фиксация қайта шықпайды, ал заметканың өзі сақталады
await p.goto(URL_ + '#/reflect'); await p.fill('#fix', 'өзгертілген'); await p.waitForTimeout(200); await p.fill('#fix', ''); await p.waitForTimeout(300); assert.equal(await p.inputValue('#fix'), '');
await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-29"]'); assert.equal(await p.locator('[data-fix="2026-12-30"]').count(), 0);
await p.goto(URL_ + '#/reflect'); await p.fill('#fix', 'ескі сынақ заметка'); await p.waitForTimeout(300); await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-30"]');
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
await p.screenshot({ path: SHOTS + '/fix.png' });
await p.goto(URL_ + '#/archive'); await p.waitForSelector('text=ескі сынақ заметка');
await p.goto(URL_ + '#/reflect/fix'); await p.reload(); await p.waitForSelector('[data-fix="2026-12-30"] >> text=ескі сынақ заметка');
// архив: кезең сүзгісі және көшіру
await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
await p.evaluate(() => { window.__c = ''; navigator.clipboard.writeText = async (t) => { window.__c = t; }; });
await p.goto(URL_ + '#/reflect/d/2026-11-10'); await p.fill('#q1', 'қараша жауабы'); await p.waitForTimeout(300);
await p.goto(URL_ + '#/reflect'); await p.fill('#q1', 'желтоқсан жауабы'); await p.waitForTimeout(300);
await p.goto(URL_ + '#/reflect/archive'); await p.waitForSelector('[data-entry="2026-11-10"]');
await p.click('main button:text-is("Айлық")'); await p.waitForSelector('[data-entry="2026-12-30"]'); assert.equal(await p.locator('[data-entry]').count(), 1);
for (const t of ['Апталық', 'Тоқсандық', 'Жылдық']) { await p.click(`main button:text-is("${t}")`); await p.waitForSelector('[data-entry="2026-12-30"]'); }
assert.equal(await p.locator('[data-entry]').count(), 2);
await p.click('button:has-text("Бәрін көшіру (2)")'); await p.waitForSelector('text=2 жазба көшірілді.');
let c = await p.evaluate(() => window.__c); assert.ok(c.indexOf('қараша жауабы') < c.indexOf('желтоқсан жауабы')); assert.match(c, /Фиксация дня: ескі сынақ заметка/);
await p.click('button[aria-label$="көшіру"] >> nth=0'); await p.waitForSelector('text=1 жазба көшірілді.'); c = await p.evaluate(() => window.__c); assert.ok(!c.includes('қараша'));
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
// Kaizen: басқа күннің проблемасы да көрініп тұрады
await p.goto(URL_ + '#/kaizen/2026-12-29'); await p.click('button:text-is("2. Проблемалар")'); await p.fill('[aria-label="Жаңа проблема"]', 'ескі сынақ проблема'); await p.press('[aria-label="Жаңа проблема"]', 'Enter');
await p.waitForSelector('[data-problem="ескі сынақ проблема"]'); await p.goto(URL_ + '#/kaizen/2026-12-30'); await p.click('button:text-is("2. Проблемалар")');
await p.waitForSelector('[data-problem="ескі сынақ проблема"]');
// маңыздылық: шұғыл және маңызды бірінші тұрады
await p.fill('[aria-label="Жаңа проблема"]', 'жаңа сынақ проблема'); await p.press('[aria-label="Жаңа проблема"]', 'Enter'); await p.click('button:text-is("Дайын")');
await p.click('[data-problem="ескі сынақ проблема"]'); await p.click('[aria-label="Маңыздылығы"] button:has-text("Шұғыл және маңызды")'); await p.waitForSelector('[aria-label="Маңыздылығы"] [aria-pressed="true"]');
await p.screenshot({ path: SHOTS + '/matrix.png' }); await p.click('button:text-is("Дайын")');
assert.equal(await p.locator('[data-problem]').first().getAttribute('data-problem'), 'ескі сынақ проблема');
assert.equal(await p.locator('[data-problem]').first().getAttribute('data-priority'), 'do');
await p.screenshot({ path: SHOTS + '/matrix-list.png' });
assert.deepEqual(errs, []); // мақсаттар: маңыздылық санаттары
await p.goto(URL_ + '#/goals'); await p.click('button:has-text("Жылдық мақсат қосу")'); await p.fill('#g-title', 'сынақ маңызды мақсат'); await p.click('button:text-is("Сақтау")');
await p.click('button:text-is("❗ Маңызды")'); await p.click('[data-group="none"] summary');
await p.selectOption('[aria-label="Маңыздылығы: сынақ маңызды мақсат"]', 'do');
await p.waitForSelector('[data-group="do"] [data-important="сынақ маңызды мақсат"]');
await p.screenshot({ path: SHOTS + '/goals-top.png' });
// басты бетте қызыл тізім, проблема да санатта
await p.goto(URL_ + '#/dashboard'); await p.waitForSelector('[data-urgent] >> text=сынақ маңызды мақсат'); await p.waitForSelector('[data-urgent] >> text=ескі сынақ проблема');
await p.waitForSelector('[data-urgent] >> text=Жылдық мақсат');
await p.screenshot({ path: SHOTS + '/urgent.png' });
await p.click('[data-more] > button'); assert.equal(await p.locator('[data-fold]').count(), 5); assert.match(await p.locator('[data-fold]').last().innerText(), /4-тоқсан мақсаттары\s+\d\d\.\d\d\.2027 – /);
await p.locator('[data-fold]').last().scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/fold-phone.png' }); await p.locator('[data-fold] button').first().click(); await p.waitForSelector('[data-goal="сынақ маңызды мақсат"]');
// ескі апталық/айлық архивтердің саны шектеледі
await p.evaluate(async () => {
  const db = await new Promise((ok) => { const r = indexedDB.open('tasbolat-os', 2); r.onsuccess = () => ok(r.result); });
  const tx = db.transaction('snapshots', 'readwrite');
  for (let i = 10; i < 30; i++) tx.objectStore('snapshots').put({ name: `архив апта 2020-01-${i}`, json: '{}', count: 1 });
  await new Promise((ok) => { tx.oncomplete = ok; });
});
await p.goto(URL_ + '#/settings'); await p.click('button:text-is("Қазір көшірме жасау")'); await p.waitForSelector('text=Көшірме жасалды.');
const names = await p.evaluate(async () => {
  const db = await new Promise((ok) => { const r = indexedDB.open('tasbolat-os', 2); r.onsuccess = () => ok(r.result); });
  return new Promise((ok) => { const r = db.transaction('snapshots').objectStore('snapshots').getAllKeys(); r.onsuccess = () => ok(r.result); });
});
assert.equal(names.filter((n) => n.startsWith('архив апта ')).length, 8);
assert.ok(names.includes('соңғы көшірме'));
assert.deepEqual(errs, []);
// бір беттегі қате бүкіл қосымшаны тоқтатпайды: мәзір жұмыс істей береді
await p.evaluate(() => { window.__sort = Array.prototype.sort; Array.prototype.sort = () => { throw new Error('сынақ қате'); }; location.hash = '/kaizen/problems'; });
await p.waitForSelector('[data-crash]'); await p.screenshot({ path: SHOTS + '/crash.png' });
await p.evaluate(() => { Array.prototype.sort = window.__sort; });
await p.click('nav[aria-label="Мәзір"] button:text-is("Қаржы")'); await p.waitForSelector('[data-crash]', { state: 'detached' });
// мақсатты ашып жапқанда таңдалған бет сақталады
await p.goto(URL_ + '#/goals'); await p.click('button:text-is("Айлық")'); await p.evaluate(() => { location.hash = '/goals/x'; }); await p.waitForTimeout(150); await p.evaluate(() => { location.hash = '/goals'; }); await p.waitForTimeout(150);
assert.equal(await p.locator('button:text-is("Айлық")').getAttribute('aria-pressed'), 'true');
// қызыл тізім карточкалары: сүйреу, белгілеу, өшіру, қайтару
await p.evaluate(() => { location.hash = '/dashboard'; }); await p.waitForSelector('[data-urgent-item]');
const order = () => p.locator('[data-urgent-item]').evaluateAll((l) => l.map((x) => x.dataset.urgentItem));
const was = await order(); assert.equal(was.length, 2);
const drag = async () => { await p.locator('[data-urgent-item]').first().scrollIntoViewIfNeeded(); const a = await p.locator('[data-urgent-item]').first().boundingBox(), b = await p.locator('[data-urgent-item]').last().boundingBox();
  const cdp = await p.context().newCDPSession(p), at = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await at('touchStart', a.x + 14, a.y + 20); await p.waitForTimeout(350); for (let i = 1; i <= 8; i++) { await at('touchMove', a.x + 14, a.y + 20 + ((b.y + b.height - a.y) * i) / 8); await p.waitForTimeout(30); }
  await p.screenshot({ path: SHOTS + '/urgent-drag.png' }); await at('touchEnd'); await p.waitForTimeout(200); };
await drag(); assert.deepEqual(await order(), [...was].reverse()); await p.waitForTimeout(400); await p.reload(); await p.waitForSelector('[data-urgent-item]'); assert.deepEqual(await order(), [...was].reverse());
await p.screenshot({ path: SHOTS + '/urgent.png' });
const undo = () => p.click('[data-urgent] ~ * button:text-is("Қайтару"), [data-vertical] button:text-is("Қайтару")');
await p.click(`[aria-label="Орындалды: ${was[0]}"]`); await p.waitForFunction(() => document.querySelectorAll('[data-urgent-item]').length === 1); await undo(); await p.waitForFunction(() => document.querySelectorAll('[data-urgent-item]').length === 2);
await p.click(`[aria-label="Жою: ${was[0]}"]`); assert.equal((await order()).length, 2); await p.click(`[aria-label="Растау: жою ${was[0]}"]`); await p.waitForFunction(() => document.querySelectorAll('[data-urgent-item]').length === 1);
await undo(); await p.waitForFunction(() => document.querySelectorAll('[data-urgent-item]').length === 2); assert.deepEqual(await order(), [...was].reverse());
// «Бүгін» пункттері: сүйреу, маңыздылық
await p.fill('#today-new', 'пункт А\nпункт Б\nпункт В'); await p.click('[data-vertical] button:has-text("Қосу")'); await p.waitForSelector('[data-today="пункт В"]');
const today = () => p.locator('[data-today]').evaluateAll((l) => l.map((x) => x.dataset.today).filter((x) => x.startsWith('пункт')));
const t0 = await today(); await p.locator(`[data-today="${t0[0]}"]`).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 150)); await p.waitForTimeout(200);
{ const a = await p.locator(`[data-today="${t0[0]}"]`).boundingBox(), b = await p.locator(`[data-today="${t0[1]}"]`).boundingBox(), cdp = await p.context().newCDPSession(p), at = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const x = a.x + 14, y = a.y + 14; await at('touchStart', x, y); await p.waitForTimeout(350); for (let i = 1; i <= 8; i++) { await at('touchMove', x, y + ((b.y + b.height - 5 - y) * i) / 8); await p.waitForTimeout(30); } await p.screenshot({ path: SHOTS + '/today-drag.png' }); await at('touchEnd'); await p.waitForTimeout(300); }
assert.deepEqual(await today(), [t0[1], t0[0], t0[2]]);
await p.click(`[data-today="${t0[2]}"] [aria-label^="Толығырақ"]`); await p.selectOption(`[data-today="${t0[2]}"] select`, 'do'); await p.waitForTimeout(400); await p.reload(); await p.waitForSelector('[data-today]'); assert.deepEqual(await today(), [t0[2], t0[1], t0[0]]);
await p.waitForSelector(`[data-urgent-item="${t0[2]}"]`); await p.locator(`[data-today="${t0[2]}"]`).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 200)); await p.screenshot({ path: SHOTS + '/today.png' });
console.log('✓ fix'); await browser.close(); server.close();
