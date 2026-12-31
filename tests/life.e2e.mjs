// Жеке аналитика: бес кезеңді ауыстыру, салыстыру, «Дерек жоқ» (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8811, r));
const URL_ = 'http://localhost:8811/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const tx = (id, date, type, amount, category) => rec('money', id, { date, type, amount, category, account: 'account:k', created: 1 });
const records = [rec('account', 'k', { name: 'Карта', kind: 'bank' }), rec('account', 'd', { name: 'Депозит', kind: 'deposit', balance: 500000, balanceDate: '2026-11-15', balanceAt: 1 }),
  tx('1', '2026-12-31', 'expense', 3000, 'Тамақ'), tx('2', '2026-12-30', 'expense', 2000, 'Тамақ'), tx('3', '2026-12-29', 'income', 100000, 'Жалақы'), tx('4', '2026-12-22', 'expense', 10000, 'Көлік'), tx('4b', '2026-12-26', 'expense', 777, 'Көлік'), tx('5', '2026-11-10', 'expense', 40000, 'Тамақ'), tx('6', '2026-07-10', 'income', 70000, 'Жалақы'), tx('7', '2025-05-05', 'expense', 9000, 'Үй'),
  rec('track', 'r', { title: '7 минут жүгіру' }), rec('track', 'b', { title: 'Чтение 30 минут в день', order: 1 }), rec('track', 'e', { title: '10 minutes English', order: 2 }), rec('track', 'long', { title: 'Өте ұзын атаулы сынақ әдеті таңертеңгі тыныс алу', order: 3 }),
  ...['31', '30', '29', '22', '21'].flatMap((x, i) => [['r', 'done'], ['b', i % 2 ? 'fail' : 'done'], ['e', i ? 'done' : 'skip'], ['long', 'fail']].map(([h, status]) => rec('mark', `track:${h}:2026-12-${x}`, { habit: 'track:' + h, date: '2026-12-' + x, status }))),
  rec('session', '2026-12-30', { date: '2026-12-30', status: 'done', minutes: 75, fields: {}, digest: {} }), rec('problem', '1', { date: '2026-12-30', title: 'Сынақ проблема', solution: 'Сынақ шешім' }), rec('resource', '1', { date: '2026-12-30', type: 'insight', title: 'Сынақ инсайт' }),
  rec('workout', '1', { date: '2026-12-29', sets: '4,3', band: false }), rec('goal', 'w', { title: 'Салмақ 80 кг', current: 90, target: 80, from: 95, unit: 'кг' }),
  rec('reflect', '2026-12-30', { date: '2026-12-30', fields: { q1: 'Телефонда отырдым', q6: 'Сынақ сабақ', fix: 'сынақ фиксация' }, done: true }), rec('reflect', '2026-12-29', { date: '2026-12-29', fields: { q3: 'Телефонда көп отырдым', q7: 'Жақсы күн' }, done: true }),
  rec('task', '1', { title: 'Іс', done: true, due: '2026-12-31', doneAt: '2026-12-31' })];
writeFileSync('/tmp/life.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
const nums = async (w) => (await p.locator(w).innerText()).replace(/[\u00a0\u202f]/g, ' ').replace(/\n/g, ' ');
const tile = (n) => nums(`[data-tile="${n}"]`), row = (n) => nums(`[data-row="${n}"]`);
await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-tiles]');
assert.doesNotMatch(await p.innerText('main'), /(^|\s)0(\s|%|$)/m, 'бос қосымшада нөл жоқ'); assert.equal(await p.locator('[data-tile] >> text=Дерек жоқ').count(), 12);
await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/life.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(300);
await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-tiles]');
const fits = async (q, w) => assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), w + ' енінен асты');
const pick = async (l) => { await p.click(`[data-life-period] button:text-is("${l}")`); await p.waitForTimeout(60); await fits(p, l); };
await p.screenshot({ path: SHOTS + '/life-day.png', fullPage: true });
assert.match(await tile('Қалды'), /−3 000 ₸ ▼ −1 000 ₸ \(−50%\)/); assert.match(await tile('Әдеттер'), /50% ▲? ?/); assert.match(await tile('Кайдзен уақыты'), /Дерек жоқ/); assert.match(await tile('Орындалған іс'), /1 бұрын: дерек жоқ/); assert.match(await tile('Таптым'), /Дерек жоқ/); assert.match(await nums('[data-compare-with]'), /кеше, 30\.12\.2026/);
{ const d = await nums('[data-days]'); assert.match(d, /Осы күні.*Тамақ.*−3 000 ₸.*Әдеттер.*Чтение 30 минут.*✓ Іс/); }
await p.click('[aria-label="Алдыңғы кезең"]'); { const d = await nums('[data-days]'); assert.match(d, /−2 000 ₸.*сынақ фиксация.*Телефонда отырдым.*Сынақ сабақ.*Сынақ шешім.*1 сағ 15 мин|−2 000 ₸.*сынақ фиксация.*Телефонда отырдым.*Сынақ сабақ.*1 сағ 15 мин.*Сынақ шешім/); }
await p.screenshot({ path: SHOTS + '/life-day.png', fullPage: true });
await pick('Апталық'); assert.equal(await p.locator('[data-day]').count(), 3); assert.match(await nums('[data-day="2026-12-29"]'), /\+100 000 ₸/); await p.click('[data-day="2026-12-30"] button'); assert.match(await nums('[data-day-body="2026-12-30"]'), /сынақ фиксация/);
assert.match(await tile('Қалды'), /95 000 ₸ ▲ \+105 000 ₸ \(\+1050%\)/); assert.match(await tile('Жұмсадым'), /5 000 ₸ ▼ −5 000 ₸ \(−50%\)/); assert.match(await tile('Кайдзен уақыты'), /1 сағ 15 мин/); assert.match(await tile('Спорт'), /3 күн ▲ \+1 күн \(\+50%\)/); assert.match(await row('Оқу уақыты'), /1 сағ/); assert.match(await row('Таза тартылу, ең көбі'), /4/); assert.match(await row('Салмақ'), /90 кг/); assert.match(await tile('Рефлексия'), /2 күн/); assert.match(await nums('[data-compare-with]'), /21\.12\.2026 – 24\.12\.2026.*аяқталмаған/);
await p.screenshot({ path: SHOTS + '/life-week.png' });
for (const t of ['Әр әдет бойынша', 'Қабылданған шешімдер', 'Негізгі инсайттар', 'Маңызды инсайттар', 'Қайталанатын проблемалар']) await p.click(`[data-more="${t}"] button`);
assert.match(await p.innerText('main'), /Сынақ шешім[\s\S]*Сынақ инсайт[\s\S]*Сынақ сабақ/); await fits(p, 'ашық'); assert.ok(await p.locator('[data-more="Маңызды инсайттар"] [data-group="2026-12-30"]').count() === 1); await p.screenshot({ path: SHOTS + '/life-week-full.png', fullPage: true });
await pick('Айлық'); assert.match(await tile('Жұмсадым'), /15 777 ₸ ▼ −24 223 ₸ \(−61%\)/); assert.match(await tile('Депозит'), /500 000 ₸/); assert.match(await row('Тамақ'), /5 000 ₸ ▼ −35 000 ₸/);
await pick('Тоқсандық'); assert.match(await tile('Жұмсадым'), /55 777 ₸/); assert.match(await tile('Таптым'), /100 000 ₸ ▲ \+30 000 ₸ \(\+43%\)/);
await pick('Жылдық'); assert.match(await tile('Таптым'), /170 000 ₸/); assert.match(await tile('Жұмсадым'), /55 777 ₸ ▲ \+46 777 ₸ \(\+520%\)/); assert.match(await nums('[data-verdict]'), /Төмендеді.*Шығыс: \+520%/);
await p.click('[aria-label="Алдыңғы кезең"]'); assert.match(await tile('Жұмсадым'), /9 000 ₸/); await p.click('[aria-label="Келесі кезең"]'); await p.click('[aria-label="Келесі кезең"]'); assert.match(await nums('[data-life-period]'), /2026 жыл/, 'болашаққа өтпейді');
// модульдің өз бетімен бірдей; деректі өзгертсе, бірден жаңарады
await p.goto(URL_ + '#/analytics/archive'); await p.waitForSelector('[data-export]');
await p.goto(URL_ + '#/habits'); await p.click('[data-view=today]'); await p.click('[data-habit="Өте ұзын атаулы сынақ әдеті таңертеңгі тыныс алу"] [data-mark="2026-12-31"]'); await p.goto(URL_ + '#/analytics'); await p.waitForSelector('[data-tiles]'); assert.match(await tile('Әдеттер'), /67%/);
const w = await open({ viewport: { width: 1366, height: 768 } }); await w.goto(URL_ + '#/settings'); await w.setInputFiles('#import', '/tmp/life.json'); await w.click('button:text-is("Біріктіру")'); await w.waitForTimeout(300);
await w.evaluate(() => document.documentElement.classList.add('dark')); await w.goto(URL_ + '#/analytics'); await w.click('[data-life-period] button:text-is("Айлық")'); await fits(w, 'компьютер'); await w.screenshot({ path: SHOTS + '/life-pc.png' }); await w.screenshot({ path: SHOTS + '/life-pc-full.png', fullPage: true });
assert.deepEqual(errs, []); console.log('✓ life'); await browser.close(); server.close();
