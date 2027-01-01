// Мақсат беті: үш меже әдеттен, тек қазіргі кезең, қолмен жазылған сан азаймайды (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8824, r));
const URL_ = 'http://localhost:8824/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const D = '2027-01-05', p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date(D + 'T10:00:00Z')); await p.goto(URL_);
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 }), T = { bar: 'Турник 10 утром', sq: '20 приседания', push: '15 отжиманий' };
const G = { level: 'year', title: '20 рет тұрақты таза тартылу. Приседанияны 50, отжиманияны 30 жеткізу', year: 2027, deadline: '2027-12-31', status: 'progress' };
writeFileSync('/tmp/lifts.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records: [...Object.entries(T).map(([k, title], order) => rec('track', k, { title, negative: false, order, archived: false })), rec('goal', 'y', G), rec('mark', 'track:sq:' + D, { habit: 'track:sq', date: D, status: 'done', amount: 15 }), rec('mark', 'track:push:2026-12-30', { habit: 'track:push', date: '2026-12-30', status: 'done', amount: 29 })] }));
const all = () => p.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const r = o.result.transaction('records').objectStore('records').getAll(); r.onsuccess = () => { o.result.close(); res(r.result.filter((x) => !x.deleted).map((x) => ({ id: x.id, kind: x.kind, ...x.data }))); }; }; }));
const go = async (h) => { await p.goto(URL_ + '#/' + h); await p.waitForTimeout(300); }, dlg = p.locator('[role=dialog]'), card = (k) => p.locator(`[data-habit="${T[k]}"]`), flat = async (l) => (await l.innerText()).replace(/\s+/g, ' '), wide = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n);
await go('settings'); await p.click('button:text-is("Қараңғы")'); await p.setInputFiles('#import', '/tmp/lifts.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(400);
await go('goals'); await p.click('button:has-text("Турник 2027 дайын жоспары")'); await p.selectOption('#tu-year', { label: G.title }); await p.click('button.primary:text-is("Қосу")'); await p.waitForTimeout(400);
// қаңтар айының саны қолмен жазылған
const jan = (await all()).find((x) => x.kind === 'goal' && x.level === 'month' && x.month === 1); await go('goals/' + jan.id); await dlg.locator('button:text-is("Өзгерту")').click(); await p.fill('#g-current', '4'); await p.fill('#g-target', '5'); await dlg.locator('button:text-is("Сақтау")').click(); await p.waitForTimeout(300);
await go('habits'); await p.click('[data-view=today]'); await card('bar').locator(`[data-mark="${D}"]`).click(); await card('bar').locator('button:text-is("Резинкасыз")').click(); await card('bar').locator('[data-num="3"]').click(); await card('push').locator(`[data-mark="${D}"]`).click(); await card('push').locator('[data-num="10"]').click(); await card('push').locator('[data-num="10"]').click(); await p.waitForTimeout(300);
{ const r = await all(); assert.equal(r.find((x) => x.id === jan.id).current, 4, 'қолмен жазылғаны азаймайды'); assert.equal(r.find((x) => x.id === 'goal:y').current, 3); }
await go('goals/goal:y'); assert.match(await flat(p.locator('[data-lifts]')), /Таза тартылу 3 \/ 20.*Приседание 15 \/ 50.*Отжимание 10 \/ 30/); assert.match(await flat(dlg), /26%/, '15, 30, 33 орташасы'); assert.equal(await p.locator('[data-next]').count(), 0);
const stage = p.locator('[data-stages]'); assert.equal(await stage.locator('button.row').count(), 2, 'тек 1-тоқсан мен қаңтар'); assert.match(await flat(stage), /1-тоқсан.*Қаңтар/); await wide('мақсат'); await p.screenshot({ path: SHOTS + '/lifts.png', fullPage: false }); await stage.locator('text=Барлық кезеңді көрсету').click(); assert.equal(await stage.locator('button.row').count(), 16); await stage.locator('text=Тек қазіргісін көрсету').click(); assert.equal(await stage.locator('button.row').count(), 2);
// атауын өзгертсе, меже де өзгереді; тоқсан өз межесімен
await p.fill('#g-name', '25 рет таза тартылу, присед 50, отжим 40'); await p.waitForTimeout(200); assert.match(await flat(p.locator('[data-lifts]')), /3 \/ 25.*15 \/ 50.*10 \/ 40/);
const q = (await all()).find((x) => x.kind === 'goal' && x.level === 'quarter' && x.quarter === 1); await go('goals/' + q.id); assert.equal(await p.locator('[data-lifts]').count(), 0); await p.fill('#g-name', 'Турник 1-тоқсан турник таза - 5, отдж- 15, присед - 30'); await p.waitForTimeout(200); assert.match(await flat(p.locator('[data-lifts]')), /3 \/ 5.*15 \/ 30.*10 \/ 15/);
assert.deepEqual(errs, []); console.log('✓ lifts'); await browser.close(); server.close(); process.exit(0);
