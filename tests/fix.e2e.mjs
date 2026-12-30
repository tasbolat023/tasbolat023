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
assert.equal(await p.locator('[data-fix]').count(), 2);
for (const t of ['Апталық', 'Жылдық', 'Айлық']) { await p.click(`main button:text-is("${t}")`); await p.waitForSelector('[data-fix="2026-12-30"]'); }
// өшірілген фиксация қайта шықпайды, ал заметканың өзі сақталады
await p.goto(URL_ + '#/reflect'); await p.fill('#fix', 'өзгертілген'); await p.waitForTimeout(200); await p.fill('#fix', ''); await p.waitForTimeout(300); assert.equal(await p.inputValue('#fix'), '');
await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-29"]'); assert.equal(await p.locator('[data-fix="2026-12-30"]').count(), 0);
await p.goto(URL_ + '#/reflect'); await p.fill('#fix', 'ескі сынақ заметка'); await p.waitForTimeout(300); await p.goto(URL_ + '#/reflect/fix'); await p.waitForSelector('[data-fix="2026-12-30"]');
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
await p.screenshot({ path: SHOTS + '/fix.png' });
await p.goto(URL_ + '#/archive'); await p.waitForSelector('text=ескі сынақ заметка');
await p.goto(URL_ + '#/reflect/fix'); await p.reload(); await p.waitForSelector('[data-fix="2026-12-30"] >> text=ескі сынақ заметка');
assert.deepEqual(errs, []); console.log('✓ fix'); await browser.close(); server.close();
