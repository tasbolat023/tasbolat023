// Кайдзен сессиясының саны: ескі проблемамен бүгін істелген жұмыс (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8812, r));
const URL_ = 'http://localhost:8812/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const tx = (id, date, type, amount, category) => rec('money', id, { date, type, amount, category, account: 'account:k', created: 1 });
const now = Date.parse('2026-12-31T03:30:00Z'), old = Date.parse('2026-12-20T03:30:00Z');
const records = [
  { ...rec('session', '2026-12-31', { date: '2026-12-31', status: 'progress', step: 4, minutes: 60, fields: { k1: 'Оқиға', summary: 'Бұл сессияда 0 проблема анықталды, 0 проблемаға шешім қабылданды. Жаңа алгоритм: 0, ереже: 0, инсайт: 0.' } }), updatedAt: now },
  { ...rec('problem', 'a', { date: '2026-12-20', title: 'Ескі проблема', solution: 'Бүгінгі шешім', status: 'algorithm', algorithmId: 'algorithm:a' }), updatedAt: now },
  { ...rec('algorithm', 'a', { date: '2026-12-20', sessionDate: '2026-12-20', title: 'Как решить', fields: {} }), updatedAt: now },
  { ...rec('problem', 'b', { date: '2026-12-21', title: 'Қозғалмаған проблема', solution: 'х' }), updatedAt: old }, { ...rec('problem', 'c', { date: '2026-12-22', title: 'Үшінші проблема' }), updatedAt: old }];
writeFileSync('/tmp/session.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/session.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(300);
// аналитикадан да көрінеді және сол жерден қосылады
await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-missed]'); assert.match(await p.locator('[data-missed]').innerText(), /Ескі проблема/); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.screenshot({ path: SHOTS + '/life-missed.png', fullPage: true });
await p.click('[data-life-period] button:text-is("Апталық")'); assert.equal(await p.locator('[data-missed]').count(), 0);
await p.goto(URL_ + '#/kaizen/2026-12-31'); await p.waitForSelector('[data-missed]');
const counts = async () => (await p.locator('[data-counts]').innerText()).replace(/\s+/g, ' ').trim(), step = (n) => p.click(`nav[aria-label="Кезеңдер"] >> text=${n}`);
assert.equal(await counts(), 'Талдау жауабы 1/7 Проблема 0 Шешім 0 Алгоритм 0 Ереже 0 Инсайт 0');
assert.equal(await p.locator('[data-missed] [aria-label^="Сессияға қосу"]').count(), 2, 'тек бүгін өзгергендер'); await p.screenshot({ path: SHOTS + '/session-missed.png', fullPage: true });
await p.click('text=Бәрін қосу (2)'); await p.waitForSelector('[data-missed]', { state: 'detached' });
assert.equal(await counts(), 'Талдау жауабы 1/7 Проблема 1 Шешім 1 Алгоритм 1 Ереже 0 Инсайт 0'); assert.match(await p.inputValue('#summary'), /1 проблема қаралды, 1 проблемаға шешім/);
// енді жаңа жұмыс бірден есептеледі: ескі проблемаға шешім, алгоритм (сақтамай жауып, қайта ашу), инсайт
await step('3. Шешімдер'); await p.click('[data-problem="Үшінші проблема"]'); await p.fill('#p-solution', 'Жаңа шешім'); await p.click('[role=dialog] button:has-text("Алгоритм жасау")'); await p.fill('#alg-title', 'Как третье'); await p.click('[role=dialog] button:text-is("Дайын")');
await p.click('[data-problem="Үшінші проблема"]'); assert.equal(await p.inputValue('#alg-title'), 'Как третье', 'сақталмаған алгоритм жоғалмайды'); await p.click('text=Алгоритмді сақтау');
await p.selectOption('[aria-label="Ресурс түрі"]', 'insight'); await p.fill('[aria-label="Ресурс атауы"]', 'Инсайт'); await p.click('text=Ресурсты сақтау'); await p.click('[role=dialog] button:text-is("Дайын")');
await step('5. Қорытынды'); assert.equal(await counts(), 'Талдау жауабы 1/7 Проблема 2 Шешім 2 Алгоритм 2 Ереже 0 Инсайт 1'); await p.screenshot({ path: SHOTS + '/session.png', fullPage: true });
await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('[data-counts]'); assert.match(await counts(), /Проблема 2 Шешім 2 Алгоритм 2/);
await p.click('text=Сессияны аяқтау'); await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-days]'); assert.match(await p.locator('[data-days]').innerText(), /Ескі проблема[\s\S]*Үшінші проблема/); assert.match((await p.locator('[data-row="Қаралған тақырып"]').innerText()).replace(/\s+/g, ' '), /проблема: 2 2/); assert.match((await p.locator('[data-more="Қабылданған шешімдер"]').innerText()).replace(/\s+/g, ' '), /шешімдер 2/); await p.click('[data-more="Қандай тақырыптар"] button'); assert.match(await p.locator('[data-more="Қандай тақырыптар"]').innerText(), /Ескі проблема/); await p.locator('[data-section="Кайдзен"]').screenshot({ path: SHOTS + '/life-kaizen.png' });
{ const q = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined }); await q.goto(URL_ + '#/settings'); await q.setInputFiles('#import', '/tmp/session.json'); await q.click('button:text-is("Біріктіру")'); await q.waitForTimeout(300); await q.goto(URL_ + '#/analytics'); await q.click('[aria-label="Сессияға қосу: Ескі проблема"]');
  await q.waitForFunction(() => /проблема: 1/.test(document.querySelector('[data-row="Қаралған тақырып"]')?.innerText ?? '')); await q.click('[data-more="Қандай тақырыптар"] button'); assert.match(await q.locator('[data-more="Қандай тақырыптар"]').innerText(), /Проблема: Ескі проблема/); }
assert.deepEqual(errs, []); console.log('✓ session'); await browser.close(); server.close();
