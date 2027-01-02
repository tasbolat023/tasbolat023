// Өмір күнтізбесі: «Әлі қанша рет?» (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8831, r));
const URL_ = 'http://localhost:8831/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const p = await (await browser.newContext({ serviceWorkers: 'block', ...devices['iPhone 13'], defaultBrowserType: undefined })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2027-01-02T14:20:00Z'));
const to = async (t) => { await p.goto(URL_ + '#/settings/life/' + t); await p.waitForSelector('h1'); await p.waitForTimeout(150); }, set = async (w, b) => { await p.fill(`#birth-${w}`, b); await p.locator(`[data-form=${w}] button:has-text("Сақтау")`).click(); await p.waitForSelector('[data-stats]'); };
const row = async (t) => (await p.locator(`[data-count="${t}"]`).innerText()).replace(/\s+/g, ' '), save = () => p.click('[data-count-form] button:has-text("Сақтау")');
const add = async (t, per, n) => { await p.locator('section:has-text("Әлі қанша рет?") >> button:text-is("Қосу")').click(); await p.fill('#count-title', t); await p.selectOption('#count-per', per); await p.fill('#count-n', n); await save(); await p.waitForSelector(`[data-count="${t}"]`); };
await to('me'); await set('me', '2002-02-23');
await p.locator('button:text-is("Қосу")').click(); assert.ok(await p.locator('[data-count-form] button:has-text("Сақтау")').isDisabled()); await p.fill('#count-title', 'x'); await p.fill('#count-n', '0'); assert.ok(await p.locator('[data-count-form] button:has-text("Сақтау")').isDisabled()); await p.click('text=Бас тарту');
await add('Кітап оқу', 'month', '1'); await add('Наурыз тойлау', 'year', '1'); await add('Үлкен сапар', 'year', '0,5');
// 02.01.2027 → 23.02.2082: 20 141 күн
assert.match(await row('Кітап оқу'), /Айына 1 рет 661 рет/); assert.match(await row('Наурыз тойлау'), /55 рет/); assert.match(await row('Үлкен сапар'), /Жылына 0,5 рет 27 рет/);
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.screenshot({ path: SHOTS + '/counts.png', fullPage: true });
await p.click('[data-count="Кітап оқу"]'); await p.fill('#count-n', '2'); assert.match(await p.innerText('[data-preview]'), /1\s323/); await p.screenshot({ path: SHOTS + '/counts-edit.png' }); await save(); assert.match(await row('Кітап оқу'), /1 323 рет/);
await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('[data-count="Кітап оқу"]'); assert.match(await row('Кітап оқу'), /1 323/);
await p.click('[data-count="Үлкен сапар"]'); await p.click('[data-count-form] >> text=Жою'); if (await p.locator('[data-count-form]').count()) await p.locator('[data-count-form] .danger, [data-count-form] button:text-is("Жою")').first().click(); await p.waitForTimeout(100); assert.equal(await p.locator('[data-count]').count(), 2);
await to('dad'); await set('dad', '1960-02-29'); assert.equal(await p.locator('text=Әлі қанша рет?').count(), 0);
assert.deepEqual(errs, []); console.log('✓ counts: қосу, есеп, өңдеу, сақталу, жою'); await browser.close(); server.close();
