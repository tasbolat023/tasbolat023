// Апта бағасы: жексенбілік қорытынды → өмір торы (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8832, r));
const URL_ = 'http://localhost:8832/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const ctx = await browser.newContext({ serviceWorkers: 'block', ...devices['iPhone 13'], defaultBrowserType: undefined }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2028-03-12T09:30:00Z')); // жексенбі 14:30
const go = async (h) => { await p.goto(URL_ + '#/' + h); await p.waitForTimeout(250); }, n = (s) => (s.match(/M/g) ?? []).length, rate = async (v) => n(await p.locator(`[data-rate=${v}]`).getAttribute('d'));
await go('settings/life/me'); await p.fill('#birth-me', '2002-02-23'); await p.locator('[data-form=me] button:has-text("Сақтау")').click(); await p.waitForSelector('[data-stats]');
assert.match(await p.innerText('[data-hours]'), /9 сағат қалды/); assert.equal(await rate('good'), 0);
// жексенбілік бетте бір басу; жазылған мәтін жоғалмайды
await go('reflect/sunday/2028-03-06'); await p.fill('#sun-hard', 'Ұйқы аз болды'); await p.click('[data-week-rate] button:has-text("Жоқ")'); assert.equal(await p.inputValue('#sun-hard'), 'Ұйқы аз болды'); await p.screenshot({ path: SHOTS + '/w-sunday.png', fullPage: true }); await p.click('text=Аптаны аяқтау');
await go('settings/life/me'); assert.equal(await rate('bad'), 1); assert.match((await p.innerText('[data-week-sum]')).replace(/\s+/g, ' '), /2028 Жақсы: 0 Орташа: 0 Өткізіп алдым: 1/);
// мысал апталар: 04.01.2027 бастап
await p.waitForTimeout(300); await p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const t = q.result.transaction('records', 'readwrite'), s = t.objectStore('records'); let x = 11; for (let i = 0; i < 60; i++) { x = (x * 48271) % 2147483647; const v = x / 2147483647, w = new Date(Date.UTC(2027, 0, 4 + 7 * i)).toISOString().slice(0, 10); s.put({ id: 'summary:sunday:' + w, kind: 'summary', deleted: false, updatedAt: 1, dirty: false, data: { period: w, text: '', fields: { mark: v < 0.55 ? 'good' : v < 0.82 ? 'mid' : 'bad', hard: 'Мысал' } } }); } s.put({ id: 'lifeevent:x', kind: 'lifeevent', deleted: false, updatedAt: 1, dirty: false, data: { who: 'me', date: '2019-06-20', title: 'Мысал', note: '' } }); t.oncomplete = () => { q.result.close(); r(); }; }; }));
await p.reload(); await p.waitForSelector('[data-week-sum]'); assert.equal((await rate('good')) + (await rate('mid')) + (await rate('bad')), 63); /* 61 апта + жыл соңындағы екі қысқа шаршы көрші аптаның түсін алады */ assert.equal(await p.locator('[data-events] circle').count(), 1);
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.locator('section:has(> div > h2:text-is("Өмір торы"))').screenshot({ path: SHOTS + '/w-grid.png' });
// шаршының ішінде баға мен жауап
{ const b = await p.locator('[data-lifegrid]').boundingBox(), vb = (await p.locator('[data-lifegrid]').getAttribute('viewBox')).split(' ').map(Number), k = b.width / vb[2], pos = { x: (3.6 + 2.4) * k, y: (1.6 + 26 + 1.2 + 0.4) * k }; await p.locator('[data-lifegrid]').click({ position: pos }); await p.click('text=Ішін ашу'); }
await p.waitForSelector('[data-week-info]'); assert.match(await p.innerText('[data-week-info]'), /Не бөгет болды: Ұйқы аз болды/); await p.screenshot({ path: SHOTS + '/w-cell.png' }); await p.click('[data-week-info] button:has-text("Иә")'); await p.waitForTimeout(100); assert.match(await p.innerText('[data-week-info]'), /Ұйқы аз болды/); assert.equal(await p.locator('[data-week-info] [aria-pressed=true]').count(), 1); await p.keyboard.press('Escape');
await p.evaluate(() => document.documentElement.classList.add('dark')); await p.waitForTimeout(150); await p.locator('section:has(> div > h2:text-is("Өмір торы"))').screenshot({ path: SHOTS + '/w-dark.png' });
await go('settings/life/dad'); await p.fill('#birth-dad', '1960-02-29'); await p.locator('[data-form=dad] button:has-text("Сақтау")').click(); await p.waitForSelector('[data-lifegrid]'); assert.equal(await rate('good'), 0); assert.equal(await p.locator('[data-week-sum]').count(), 0);
assert.deepEqual(errs, []); console.log('✓ weekrate: баға, тор, шаршы іші, сағат, әкенің торына әсері жоқ'); await browser.close(); server.close();
