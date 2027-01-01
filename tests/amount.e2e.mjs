// Әдеттің саны: минут, рет, бет (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8819, r));
const URL_ = 'http://localhost:8819/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const at = async (d) => { await p.clock.setFixedTime(new Date(d + 'T04:00:00Z')); };
const T = { run: '7 минут беговая дорожка', sq: '20 приседания', push: '15 отжиманий', read: 'Чтение 30 минут в день', bar: 'Турник 10 утром+ вис 30 сек', bed: 'Заправить постель', mind: 'Мысленная проработка' };
const records = [...Object.entries(T).map(([k, title], order) => rec('track', k, { title, negative: false, order, archived: false })), ...['2026-12-28', '2026-12-29'].map((d) => ({ ...rec('mark', 'track:run:' + d, { habit: 'track:run', date: d, status: 'done' }) }))];
writeFileSync('/tmp/amount.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
await p.goto(URL_ + '#/settings'); await p.click('button:text-is("Қараңғы")'); await p.setInputFiles('#import', '/tmp/amount.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(400);
const wide = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n), card = (k) => p.locator(`[data-habit="${T[k]}"]`), cell = (k, d) => card(k).locator(`[data-mark="${d}"]`), D = '2026-12-31', chip = (k, n) => card(k).locator(`[data-amount] button:text-is("${n}")`);
const marks = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result.transaction('records').objectStore('records').getAll(); s.onsuccess = () => { q.result.close(); r(Object.fromEntries(s.result.filter((x) => x.kind === 'mark' && !x.deleted).map((x) => [x.data.habit.slice(6) + ' ' + x.data.date, [x.data.status, x.data.amount ?? 0]]))); }; }; }));
await p.goto(URL_ + '#/habits'); await p.waitForSelector('[data-habit]');
// галочка: ең азы жазылады, түймелер шығады, таңдағанша кетпейді
await cell('run', D).click(); await p.waitForSelector('[data-amount]'); await p.waitForTimeout(2500); assert.equal(await card('run').count(), 1, 'санын таңдауға уақыт бар'); assert.equal((await cell('run', D).innerText()).trim(), '7'); await wide('түймелер'); await p.screenshot({ path: SHOTS + '/amt-pick.png' });
await chip('run', 15).click(); await p.waitForTimeout(1300); assert.equal(await card('run').count(), 0, 'таңдаған соң кетеді');
// басқа сан: жазып жатқанда кетпейді; үтір де болады
await cell('read', D).click(); await card('read').locator('button:text-is("басқа")').click(); await p.waitForTimeout(7000); assert.equal(await card('read').count(), 1); await card('read').locator('input').fill('47,5'); await card('read').locator('button:text-is("Сақтау")').click(); await p.waitForTimeout(1300); assert.equal(await card('read').count(), 0);
// таңдамаса да кетеді, ең азы қалады; саны жоқ әдет бұрынғыдай
await cell('bar', D).click(); await cell('bed', D).click(); assert.equal(await card('bed').locator('[data-amount]').count(), 0); await p.waitForTimeout(2000); assert.equal(await card('bed').count(), 0); await p.waitForTimeout(5000);
// турник: түрі таңдалмайынша сан шықпайды, әдет те кетпейді
assert.equal(await card('bar').count(), 1); await card('bar').locator('button:text-is("Түрін таңдау")').click(); assert.equal(await card('bar').locator('[data-band]').count(), 2); assert.equal(await chip('bar', 10).count(), 0); await p.screenshot({ path: SHOTS + '/band-1.png' });
await card('bar').locator('[data-band=free]').click(); await chip('bar', 10).waitFor(); await wide('резинка'); await p.screenshot({ path: SHOTS + '/band-2.png' }); await chip('bar', 15).click(); await p.waitForTimeout(1300); assert.equal(await card('bar').count(), 0);
await p.click('[data-view=today]'); assert.match(await card('bar').locator('[data-week-amount]').innerText(), /15 рет · резинкасыз/); await card('bar').locator('[data-week-amount] button').click(); assert.equal(await card('bar').locator('[data-band=free]').getAttribute('aria-pressed'), 'true'); await card('bar').locator('[data-band=band]').click(); await chip('bar', 10).click(); assert.match(await card('bar').locator('[data-week-amount]').innerText(), /10 рет · резинкамен/); await card('bar').scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOTS + '/band-3.png' });
await card('bar').locator('button').first().click(); assert.match((await p.innerText('[data-bands]')).replace(/\s+/g, ' '), /Резинкамен 10 рет \(1 күн, ең көбі 10\) Резинкасыз —/); await p.click('button:has-text("Барлық әдеттер")'); await p.click('[data-view=left]');
await cell('mind', D).click(); await card('mind').locator('[data-amount]').waitFor(); assert.equal((await cell('mind', D).innerText()).trim(), '', 'атауында саны жоқ: минут ойдан қойылмайды'); await chip('mind', 5).click(); await p.waitForTimeout(1300); assert.equal(await card('mind').count(), 0);
await p.waitForTimeout(300); { const m = await marks(); assert.deepEqual(m['mind ' + D], ['done', 5]); assert.deepEqual(m['run ' + D], ['done', 15]); assert.deepEqual(m['read ' + D], ['done', 47.5]); assert.deepEqual(m['bar ' + D], ['done', 10]); assert.deepEqual(m['bed ' + D], ['done', 0]); assert.deepEqual(m['run 2026-12-28'], ['done', 0], 'ескі күнге сан ойдан қосылмайды'); }
// «Бүгін»: санын бассаң өзгерту ашылады, белгі бұзылмайды; қайта бассаң белгі ауысады
await p.click('[data-view=today]'); assert.match(await card('run').locator('[data-week-amount]').innerText(), /Осы апта: 15 мин/); await cell('run', D).click(); assert.equal(await cell('run', D).getAttribute('data-status'), 'done'); await chip('run', 60).click(); assert.match(await card('run').innerText(), /60 мин/); await wide('бүгін'); await p.screenshot({ path: SHOTS + '/amt-today.png' });
await cell('run', '2026-12-28').click(); assert.equal(await cell('run', '2026-12-28').getAttribute('data-status'), 'done'); await chip('run', 7).click(); assert.match(await card('run').locator('[data-week-amount]').innerText(), /67 мин/);
await cell('sq', D).click(); await cell('sq', D).click(); assert.equal(await cell('sq', D).getAttribute('data-status'), 'skip');
// әдеттің іші: қорытынды, диаграмма, күнмен жазу, атауын өзгерту
await card('run').locator('text=7 минут').first().click(); await p.waitForSelector('[data-amounts]'); const sums = async () => (await p.locator('[data-amounts]').innerText()).replace(/\s+/g, ' ');
assert.match(await sums(), /Осы апта 67 мин Осы ай 67 мин Осы жыл 67 мин Барлығы 67 мин Бір күнге орташа 33,5 мин Ең көбі, 31\.12\.2026 60 мин/); assert.match(await p.innerText('[data-blank]'), /^1 күн/); await p.waitForSelector('[data-amount-chart] .recharts-bar-rectangle path');
await p.fill('[aria-label="Саны жазылатын күн"]', '2026-12-29'); await p.locator('[data-amount="2026-12-29"] button:text-is("басқа")').click(); await p.locator('[data-amount="2026-12-29"] input').fill('9'); await p.locator('[data-amount="2026-12-29"] button:text-is("Сақтау")').click(); assert.match(await sums(), /Осы апта 76 мин/); assert.equal(await p.locator('[data-blank]').count(), 0); await wide('іші'); await p.screenshot({ path: SHOTS + '/amt-detail.png', fullPage: true });
for (const t of ['Ай', 'Жыл']) { await p.click(`button:text-is("${t}")`); assert.match(await p.innerText('[data-period-sum]'), /76 мин/); }
await p.fill('[aria-label="Әдет атауы"]', 'Беговая'); await p.locator('[aria-label="Әдет атауы"] + button').click(); await p.waitForSelector('h2:has-text("Беговая")'); assert.equal(await p.inputValue('[aria-label="Ең азы"]'), '7', 'атауы қысқарса да ең азы қалады'); assert.match(await sums(), /76 мин/);
await p.selectOption('[aria-label="Немен өлшенеді"]', 'off'); assert.equal(await p.locator('[data-amounts]').count(), 0); await p.selectOption('[aria-label="Немен өлшенеді"]', 'мин'); assert.match(await sums(), /76 мин/);
// келесі апта: дәл сол күнмен салыстыру; басты бет; жалпы аналитика нақты минутты алады
await p.goto(URL_ + '#/habits/analysis'); await p.waitForSelector('[data-rate="Беговая"]'); assert.match(await p.innerText('[data-rate="Беговая"]'), /76 мин/);
await at('2027-01-04'); await p.reload(); await p.goto(URL_ + '#/dashboard'); await p.waitForSelector('[data-todayhabit="Беговая"]'); await p.click('[data-todayhabit="Беговая"] [data-mark]'); await p.locator('[data-todayhabit="Беговая"] [data-amount] button:text-is("9")').click(); assert.equal((await p.locator('[data-todayhabit="Беговая"] [data-mark]').innerText()).trim(), '9'); await wide('басты');
await p.goto(URL_ + '#/habits'); await p.click('[data-view=today]'); await p.locator('[data-habit="Беговая"] >> text=Беговая').first().click(); assert.match(await p.innerText('[data-change]'), /▲ 2 мин/);
await at(D); await p.reload(); await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-tiles]'); assert.match((await p.innerText('main')).replace(/\s+/g, ' '), /Оқу уақыты 48 мин/);
assert.deepEqual(errs, []); console.log('✓ amount'); await browser.close(); server.close(); process.exit(0);
