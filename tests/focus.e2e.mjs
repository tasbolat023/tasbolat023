// Негізгі проблема нүкте қойылғанша келесі күнге көшеді (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8818, r));
const URL_ = 'http://localhost:8818/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const at = (d) => p.clock.setFixedTime(new Date(d + 'T04:00:00Z'));
const day = async (d) => { await at(d); await p.goto(URL_ + '#/kaizen'); await p.reload(); await p.waitForSelector('text=Бүгінгі сессия'); };
const records = [rec('problem', 'a', { date: '2026-12-20', title: 'Кеш ұйықтау', status: 'new' }), rec('problem', 'b', { date: '2026-12-21', title: 'Телефонға көп қарау', status: 'new' })];
writeFileSync('/tmp/focus.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined, colorScheme: 'dark' });
await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/focus.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(400);
const db = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result, n = [...s.objectStoreNames].includes('records') ? 'records' : s.objectStoreNames[0], g = s.transaction(n).objectStore(n).getAll(); g.onsuccess = () => { s.close(); r(Object.fromEntries(g.result.map((x) => [x.id, x.data]))); }; }; }));
const problems = () => p.locator('ol button, nav button, button').filter({ hasText: /Проблемалар/ });
const toStep = async (d) => { await p.goto(URL_ + '#/kaizen/' + d); await p.waitForTimeout(300); if (await p.locator('[data-focus-brief]').count()) await p.click('[data-focus-brief] button'); else if (!(await p.getByText('Негізгі проблема').count())) await problems().last().click(); await p.waitForSelector('text=Негізгі проблема'); };
const wide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

// 1-күн: таңдау
await toStep('2026-12-31'); assert.equal(await p.locator('[data-focus]').count(), 0);
await p.selectOption('[aria-label="Негізгі проблеманы таңдау"]', 'problem:a'); await p.waitForSelector('[data-focus="Кеш ұйықтау"]');
assert.equal(await p.locator('[data-day-no]').innerText(), '1-күн');
await p.waitForTimeout(300); assert.deepEqual((await db())['problem:a'].log ?? {}, {}, 'таңдаудың өзі жұмыс күні емес');
await p.fill('#focus-day', 'Телефонмен жатып қаламын'); await p.fill('#focus-next', 'Телефонды басқа бөлмеге қою'); await p.waitForTimeout(500);
await wide(); await p.screenshot({ path: SHOTS + '/focus1.png' });
// 2-күн: өзі көшеді, кешегі жоспар көрінеді, бүгінгі өріс бос
await day('2027-01-01'); assert.match(await p.locator('[data-focus-brief]').innerText(), /2-күн[\s\S]*Кеш ұйықтау[\s\S]*басқа бөлмеге/); await wide(); await p.screenshot({ path: SHOTS + '/focus2.png' });
await toStep('2027-01-01'); assert.equal(await p.inputValue('#focus-day'), ''); assert.match(await p.locator('[data-from-yesterday]').innerText(), /басқа бөлмеге/);
await p.waitForTimeout(300); assert.deepEqual(Object.keys((await db())['problem:a'].log), ['2026-12-31'], 'ашқанның өзі жұмыс күні емес');
await p.fill('#focus-day', 'Телефон ас үйде тұрды'); await p.waitForTimeout(500);
// 4-күн: бір күн өткізіп алынды, бәрібір тұр
await day('2027-01-03'); await toStep('2027-01-03'); assert.equal(await p.locator('[data-day-no]').innerText(), '4-күн'); assert.match(await p.locator('[data-focus]').innerText(), /жұмыс істелген: 2 күн/);
await p.click('[data-focus-past] summary'); assert.equal(await p.locator('[data-note-day]').count(), 2); await p.screenshot({ path: SHOTS + '/focus3.png', fullPage: true });
// ауыстыру: екі рет басу керек, жазбалар сақталады
const other = p.locator('[aria-label="Осымен айналысамын: Телефонға көп қарау"]'); await other.click(); assert.match(await other.innerText(), /қайта басыңыз/); assert.equal(await p.locator('[data-focus="Кеш ұйықтау"]').count(), 1);
await other.click(); await p.waitForSelector('[data-focus="Телефонға көп қарау"]');
const back = p.locator('[aria-label="Осымен айналысамын: Кеш ұйықтау"]'); await back.click(); await back.click(); await p.waitForSelector('[data-focus="Кеш ұйықтау"]'); assert.equal(await p.locator('[data-day-no]').innerText(), '4-күн');
// нүкте қою: алдымен сұрайды
await p.click('button:text-is("Нүкте қою")'); await p.click('button:text-is("Әлі бітпеді")'); assert.equal(await p.locator('[data-focus]').count(), 1);
await p.click('button:text-is("Нүкте қою")'); await p.fill('#focus-out', '23:00-де ұйықтаймын'); await p.click('button:text-is("Иә, нүкте қою")'); await p.waitForSelector('text=Нүкте қойылды'); await wide(); await p.screenshot({ path: SHOTS + '/focus4.png' });
await p.waitForTimeout(400); const a = (await db())['problem:a']; assert.equal(a.status, 'solved'); assert.equal(a.outcome, '23:00-де ұйықтаймын'); assert.equal(a.days['2026-12-31'], 'Телефонмен жатып қаламын'); assert.match(a.log['2027-01-03'], /s/);
// келесі күні енді шықпайды
await day('2027-01-04'); assert.equal(await p.locator('[data-focus-brief]').count(), 0);
await p.goto(URL_ + '#/kaizen/problems'); await p.getByText('Кеш ұйықтау').first().click(); await p.waitForSelector('[data-days]'); assert.equal(await p.inputValue('#p-outcome'), '23:00-де ұйықтаймын'); await p.screenshot({ path: SHOTS + '/focus5.png' });
assert.deepEqual(errs, []); console.log('✓ кайдзен: проблема нүкте қойылғанша күн сайын көшеді'); await browser.close(); server.close(); process.exit(0);
