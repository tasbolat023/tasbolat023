// Мақсатқа қадам: мақсат таңдау, орындалған істер, ертеңгі қадам (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8836, r));
const URL_ = 'http://localhost:8836/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2027-01-10T10:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const goal = (id, title, x = {}) => rec('goal', id, { level: 'year', title, year: 2027, status: 'todo', progress: 10, deadline: '2027-12-31', ...x });
const records = [goal('a', 'Ағылшын'), goal('b', 'Тартылу'), goal('c', 'Біткен', { status: 'done' }), goal('d', 'Ескі жыл', { year: 2026 }),
  rec('track', 'en', { title: 'Подкаст', negative: false, order: 0, archived: false, unit: 'мин' }), rec('track', 'no', { title: 'Кола', negative: true, order: 1, archived: false }),
  rec('mark', 'track:en:2027-01-10', { habit: 'track:en', date: '2027-01-10', status: 'done', amount: 10 }), rec('mark', 'track:no:2027-01-10', { habit: 'track:no', date: '2027-01-10', status: 'done' }),
  rec('task', 'x', { title: 'Сөз жаттау', due: '2027-01-10', done: true, doneAt: '2027-01-10', goalId: null })];
writeFileSync('/tmp/goalstep.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
const db = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result.transaction('records').objectStore('records').getAll(); s.onsuccess = () => { q.result.close(); r(Object.fromEntries(s.result.filter((x) => !x.deleted).map((x) => [x.id, x.data]))); }; }; }));
const at = async (t, h) => { await p.clock.setFixedTime(new Date(t)); await p.goto(URL_ + '#/' + h); await p.reload(); await p.waitForTimeout(400); };
const on = () => p.locator('[aria-label="Қай мақсат"] [aria-pressed=true]').allInnerTexts();
await at('2027-01-10T15:00:00Z', 'reflect'); assert.match(await p.innerText('[data-goalstep]'), /Жылдық мақсат жоқ/);
await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/goalstep.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(600);
await at('2027-01-10T15:00:00Z', 'reflect/evening/2027-01-10');
assert.deepEqual((await p.locator('[aria-label="Қай мақсат"] button').allInnerTexts()).sort(), ['Ағылшын', 'Тартылу']); assert.deepEqual(await on(), []);
assert.deepEqual(await p.locator('[data-fact]').evaluateAll((l) => l.map((x) => x.dataset.fact)), ['Сөз жаттау', 'Подкаст: 10 мин']);
await p.click('[data-goalstep] button:text-is("Ағылшын")'); await p.fill('#q8', 'өзім жаздым'); await p.click('[data-fact^="Подкаст"]'); await p.click('[data-fact="Сөз жаттау"]'); await p.click('[data-fact="Сөз жаттау"]');
assert.equal(await p.inputValue('#q8'), 'өзім жаздым\n✓ Подкаст: 10 мин');
await p.locator('#step').pressSequentially('2 минут сөйлеу'); assert.equal(await p.inputValue('#step'), '2 минут сөйлеу');
assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.locator('[data-goalstep]').screenshot({ path: SHOTS + '/goalstep.png' }); await p.waitForTimeout(400);
{ const d = await db(), r = d['reflect:2027-01-10']; assert.equal(r.goal, 'goal:a'); assert.deepEqual(Object.keys(r.fields), ['q8']); const s = d['task:step:2027-01-11']; assert.equal(s.title, '2 минут сөйлеу'); assert.equal(s.due, '2027-01-11'); assert.ok(!s.goalId); }
// келесі күн: қадам «Бүгін» тізімінде, мақсат өзі тұрады
await at('2027-01-11T05:00:00Z', 'dashboard'); await p.click('[data-today="2 минут сөйлеу"] input[type=checkbox]');
await at('2027-01-11T15:00:00Z', 'reflect'); assert.deepEqual(await on(), ['Ағылшын']); assert.ok(await p.isChecked('[data-planned] input')); await p.click('[data-fact="2 минут сөйлеу"]');
await p.fill('#step', 'уақытша'); await p.fill('#step', ''); await p.waitForTimeout(400);
{ const d = await db(); assert.equal(d['reflect:2027-01-11'].goal, 'goal:a'); assert.equal(d['reflect:2027-01-11'].fields.q8, '✓ 2 минут сөйлеу'); assert.ok(!d['task:step:2027-01-12']); assert.equal(d['goal:a'].progress, 10); }
await at('2027-01-11T15:00:00Z', 'reflect/month'); assert.match(await p.innerText('main'), /Мақсат бойынша қадам жасалған күн\s+Ағылшын\s+2 күн/);
// өткен күнде ертеңгі қадам сұралмайды
await at('2027-01-20T15:00:00Z', 'reflect/d/2027-01-10'); assert.equal(await p.locator('#step').count(), 0);
assert.deepEqual(errs, []); console.log('✓ goalstep'); await browser.close(); server.close(); process.exit(0);
