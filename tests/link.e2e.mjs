// Әдет → мақсат: таза тартылу, English тапсырмасы; қайтару; қолмен жазылған тиілмейді (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8823, r));
const URL_ = 'http://localhost:8823/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const D = '2027-01-05', p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date(D + 'T10:00:00Z')); await p.goto(URL_);
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 }), T = { bar: 'Турник 10 утром', en: '10 minutes English' };
writeFileSync('/tmp/link.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records: Object.entries(T).map(([k, title], order) => rec('track', k, { title, negative: false, order, archived: false })) }));
const all = () => p.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const r = o.result.transaction('records').objectStore('records').getAll(); r.onsuccess = () => { o.result.close(); res(r.result.filter((x) => !x.deleted).map((x) => ({ id: x.id, kind: x.kind, ...x.data }))); }; }; }));
const go = async (h) => { await p.goto(URL_ + '#/' + h); await p.waitForTimeout(300); }, dlg = p.locator('[role=dialog]'), card = (k) => p.locator(`[data-habit="${T[k]}"]`), wide = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n);
await go('settings'); await p.click('button:text-is("Қараңғы")'); await p.setInputFiles('#import', '/tmp/link.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(400);
for (const n of ['Турник', 'English']) { await go('goals'); await p.click(`button:has-text("${n} 2027 дайын жоспары")`); await p.click('button.primary:text-is("Қосу")'); await p.waitForTimeout(300); }
// апта жоспары әлі жоқ кезде жазылған турник апта қосылған соң да есепке кіреді
await go('habits'); await p.click('[data-view=today]'); await card('bar').locator(`[data-mark="${D}"]`).click(); await card('bar').locator('button:text-is("Резинкасыз")').click(); await card('bar').locator('[data-num="3"]').click(); await card('bar').locator('button:text-is("Резинкамен")').click(); await card('bar').locator('[data-num="8"]').click(); assert.match(await card('bar').locator('[data-linked]').innerText(), /Турник 2027, резинкасыз ең көбі 3/); await p.waitForTimeout(300);
{ const r = await all(); assert.equal(r.find((x) => x.kind === 'goal' && x.level === 'year' && x.plan === 'turnik2027').current, 3); assert.equal(r.filter((x) => x.kind === 'workout').length, 0); }
for (const n of ['Турник', 'English']) { await go('goals'); await p.click(`[data-card]:has-text("${n} 2027")`); await dlg.locator('button:has-text("Апта қосу: 04.01–10.01")').click(); await p.waitForTimeout(300); if (n === 'Турник') { assert.match((await p.locator('[data-turnik]').innerText()).replace(/\s+/g, ' '), /таза тартылу 3 Резинкамен ең жоғары 8 Жалпы жаттығу 1 Осы аптада 1 \/ 2/); assert.equal(await p.locator('[data-workout]').count(), 2); assert.equal(await p.locator('[data-workout] button').count(), 0); await p.locator('[data-turnik]').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/link-goal.png' }); } await p.keyboard.press('Escape'); }
const task = async (f) => (await all()).filter((x) => x.kind === 'task' && f(x)); assert.deepEqual((await task((t) => !t.skill)).map((t) => [t.due, t.done]).sort(), [['2027-01-05', true], ['2027-01-08', false]]);
// English: 05.01 Speaking 15, Listening 12. Аз минут белгілемейді, жеткенде белгілейді, азайса қайтады
const sp = async () => { await p.waitForTimeout(250); return (await task((t) => t.skill === 'speaking' && t.due === D)).map((t) => [t.done, t.spent])[0]; };
await go('habits'); await p.click('[data-view=today]'); await card('en').locator(`[data-mark="${D}"]`).click(); await card('en').locator('[data-skill="speaking"]').click(); assert.deepEqual(await sp(), [false, 10]); assert.match(await card('en').locator('[data-linked]').innerText(), /Speaking · 15 мин \(10\/15\)/); await card('en').locator('[data-num="15"]').click(); assert.deepEqual(await sp(), [true, 15]); await wide('ағылшын'); await card('en').locator('[data-linked]').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/link-en.png' });
assert.equal((await task((t) => t.done && t.skill)).length, 1, 'басқа күн мен басқа бағыт тиілмейді'); await card('en').locator('button:text-is("Speaking өшіру")').click(); assert.deepEqual(await sp(), [false, 0]);
// қолмен белгіленген іс өзгермейді
await go('dashboard'); if (await p.locator('[data-every]').count()) await p.click('[data-every]'); await p.locator('input[type=checkbox][aria-label="Speaking · 15 мин"]').nth(1).click(); /* біріншісі — 04.01, мерзімі өткен */ await p.waitForTimeout(300); const before = await sp(); if (before[0]) { await go('habits'); await p.click('[data-view=today]'); await card('en').locator(`[data-mark="${D}"]`).click(); await card('en').locator('[data-skill="speaking"]').click(); await card('en').locator('[data-num="5"]').click(); assert.deepEqual(await sp(), before); } assert.ok(before[0], 'қолмен белгіленді');
// аналитика екі рет қоспайды
await go('analytics'); assert.match((await p.locator('[data-row="Таза тартылу, ең көбі"]').innerText()), /3/); assert.match((await p.locator('[data-row="Турник жаттығуы"]').innerText()), /1/); await wide('аналитика');
assert.deepEqual(errs, []); console.log('✓ link'); await browser.close(); server.close(); process.exit(0);
