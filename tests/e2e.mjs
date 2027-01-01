import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { db, as } from './pg.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = req.url.split('?')[0].slice(1) || 'index.html';
  try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); }
});
await new Promise((r) => server.listen(8791, r));
const URL_ = 'http://localhost:8791/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const errors = [];
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 860 }, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET/.test(m.text()) && errors.push(m.text()));
  await page.goto(URL_);
  await page.waitForSelector('h1');
  return { ctx, page };
};
const nav = async (page, hash) => { await page.evaluate((h) => (location.hash = '/' + h), hash); await page.waitForTimeout(150); };
const ok = (name) => console.log('✓', name);
const noOverflow = async (page, name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + name);

const { ctx, page } = await open();
// 1. Күнделік → архив, бір дана
await nav(page, 'calendar');
await page.click('[data-date="2027-01-15"]');
await page.fill('#entry-text', 'Бірінші жазба: бассейн');
await page.click('text=Сұрақтар бойынша жазу');
await page.fill('#entry-learned', 'Жаңа сөз үйрендім');
await page.reload(); await page.waitForSelector('#entry-text');
assert.equal(await page.inputValue('#entry-text'), 'Бірінші жазба: бассейн'); ok('автосақтау және бетті жаңарту');
await nav(page, 'archive');
assert.equal(await page.locator('[data-entry]').count(), 1);
await page.fill('#search', 'үйрендім'); assert.equal(await page.locator('[data-entry]').count(), 1);
await page.selectOption('#month', '2'); assert.equal(await page.locator('[data-entry]').count(), 0);
await page.selectOption('#month', '1'); await page.selectOption('#quarter', '1');
await page.click('[data-entry="2027-01-15"]');
await page.fill('#entry-text', 'Архивтен өзгертілді'); await page.keyboard.press('Escape');
await nav(page, 'calendar/2027-01-15');
assert.equal(await page.inputValue('#entry-text'), 'Архивтен өзгертілді'); ok('архивтегі өзгеріс күнтізбеде көрінеді, дубликат жоқ');
// 2. Kaizen Hour
await nav(page, 'kaizen/2027-01-15');
assert.match(await page.innerText('header p'), /Басталмаған/);
await page.fill('#k1', 'Кеш тұрдым. Жиналысқа кешіктім'); await page.click('button:text-is("Келесі сұрақ")'); await page.fill('#k2', 'телефон');
const stepTo = (n) => page.click(`nav[aria-label="Кезеңдер"] >> text=${n}`);
await stepTo('2. Проблемалар'); await page.fill('[aria-label="Жаңа проблема"]', 'Таңертең кеш тұру'); await page.press('[aria-label="Жаңа проблема"]', 'Enter');
await page.fill('#p-what', 'Оятқышты өшірдім'); await page.fill('#p-solution', 'Телефонды алысқа қою'); assert.equal(await page.inputValue('#p-status'), 'decided');
await page.click('[role=dialog] button:has-text("Алгоритм жасау")'); await page.fill('#alg-title', 'Ерте тұру'); await page.click('text=Алгоритмді сақтау');
assert.ok(await page.isVisible('text=сөзінен басталуы керек'));
await page.fill('#alg-title', 'Как рано вставать'); await page.fill('#alg-steps', 'Оятқыш қою\nТелефонды алысқа қою'); await page.click('text=Алгоритмді сақтау');
await page.fill('[aria-label="Ресурс атауы"]', 'Ұйқы ережесі'); await page.click('text=Ресурсты сақтау');
assert.equal(await page.inputValue('#p-status'), 'algorithm'); await page.click('[role=dialog] button:text-is("Дайын")');
await stepTo('4. Ресурстар'); await page.click('text=Жеке алгоритм қосу'); await page.fill('#alg-title', 'Как экономить время?'); await page.click('text=Алгоритмді сақтау');
await stepTo('5. Қорытынды');
assert.match(await page.locator('[data-counts]').innerText(), /Талдау жауабы\s*\d\/7[\s\S]*Проблема\s*1[\s\S]*Шешім\s*1[\s\S]*Алгоритм\s*2[\s\S]*Ереже\s*1/);
await page.fill('#minutes', '90'); await page.click('text=Сессияны аяқтау'); await page.waitForSelector('[data-month-stats]'); assert.equal(await page.locator('text=Осы айдағы алгоритмдер').count(), 0);
await page.evaluate(() => { location.hash = '#/kaizen/results'; }); await page.selectOption('#r-year', '2027'); await page.waitForSelector('[data-day="2027-01-15"]');
assert.match(await page.locator('[data-day="2027-01-15"]').innerText(), /Проблеманы шешу[\s\S]*Аяқталған/); ok('Kaizen Hour: сессия, проблема, алгоритм, ресурс, қорытынды');
await nav(page, 'kaizen/2027-01-16'); await page.fill('#k1', 'бітпеген'); await stepTo('2. Проблемалар');
await page.fill('[aria-label="Жаңа проблема"]', 'Тағы таңертең кеш тұрдым'); await page.press('[aria-label="Жаңа проблема"]', 'Enter');
await page.waitForSelector('[data-similar] >> text=Телефонды алысқа қою'); await page.click('text=Осымен байланыстыру'); await page.waitForSelector('text=Тарихы: тағы 1 рет'); await page.click('[role=dialog] button:text-is("Дайын")'); ok('қайталанған проблема танылды, ескі шешім көрсетілді');
await nav(page, 'kaizen/problems'); assert.equal(await page.locator('[data-problem]').count(), 2); await page.fill('[aria-label="Проблема іздеу"]', 'Тағы'); assert.equal(await page.locator('[data-problem]').count(), 1);
await nav(page, 'kaizen/stats'); assert.match(await page.locator('[data-total]').innerText(), /Kaizen жасаған күн\s*1[\s\S]*Сағат\s*1\.5[\s\S]*Проблема\s*2[\s\S]*Алгоритм\s*2/); ok('Kaizen: проблема сүзгісі мен жинақ');
await nav(page, 'kaizen/library');
assert.match(await page.innerText('main'), /Как рано вставать/); assert.equal(await page.locator('[data-resource]').count(), 1); await page.click('text=Как рано вставать');
assert.equal(await page.locator('[role=dialog] input[type=checkbox]').count(), 2); await page.keyboard.press('Escape'); ok('алгоритм кітапханасы');
// 3. Мақсаттар
await nav(page, 'goals');
await page.click('text=Жылдық мақсат қосу'); await page.fill('#g-title', 'Ағылшынша еркін сөйлеу'); await page.click('button:text-is("Сақтау")');
await page.click('main >> text=Ағылшынша еркін сөйлеу');
await page.click('button:has-text("Тоқсандық мақсат қосу")'); await page.fill('#g-title', 'A2 деңгейі'); await page.click('[role=dialog] button:text-is("Сақтау")');
await page.click('[role=dialog] button.row:has-text("A2 деңгейі")');
await page.click('button:has-text("Айлық мақсат қосу")'); await page.fill('#g-title', '300 сөз'); await page.click('[role=dialog] button:text-is("Сақтау")');
await page.click('[role=dialog] button.row:has-text("300 сөз")');
await page.waitForSelector('[role=dialog] >> text=Айлық мақсат ·');
for (const t of ['100 сөз', '200 сөз']) { await page.fill('#task-title', t); await page.press('#task-title', 'Enter'); }
await page.click('[role=dialog] input[type=checkbox][aria-label="100 сөз"]');
await nav(page, 'goals');
assert.match(await page.innerText('main'), /Ағылшынша еркін сөйлеу\s*4%/); ok('Жыл → Тоқсан → Ай → Тапсырма байланысы, прогресс 4% (кезең бойынша)');
await nav(page, 'cycle/1'); await page.locator('summary').first().click(); await page.fill('#plan-1', 'Күнде 10 сөз');
await nav(page, 'cycle/1/2027/rest'); await page.fill('#rest-wins', 'Үлгердім'); await nav(page, 'cycle/1/2027');
await page.locator('summary').first().click(); assert.equal(await page.inputValue('#plan-1'), 'Күнде 10 сөз'); ok('12+1 цикл және 13-апта');
// 4. Dashboard, аналитика, права
// мақсат тізімдері жиналып тұрады, басқанда ашылады
const unfold = async () => { await page.locator('[data-more] > button[aria-expanded=false]').click(); const f = page.locator('[data-fold] button[aria-expanded]'); await f.first().waitFor(); assert.equal(await page.locator('[data-goal]').count(), 0, 'тізім жиналған'); for (let i = 0; i < await f.count(); i++) await f.nth(i).click(); };
await nav(page, 'dashboard'); await unfold();
assert.equal(await page.locator('[aria-label="Бүгінгі іс"]').count(), 0); ok('басты бетте «Бүгін» блогы жоқ');
for (const t of ['Ағылшынша еркін сөйлеу', 'A2 деңгейі', '200 сөз', 'Жылдық мақсаттар']) assert.match(await page.innerText('main'), new RegExp(t));
await page.screenshot({ path: SHOTS + '/dash.png', fullPage: true }); ok('Dashboard');
await nav(page, 'analytics/archive'); await page.click('button:text-is("Жыл")'); if (!(await page.innerText('main')).includes('01.01.2027')) await page.click('[aria-label="Келесі кезең"]');
const a = await page.innerText('main');
assert.match(a, /Жазбасы бар күн\s*1/); assert.doesNotMatch(a, /Kaizen Session|Кайдзен сағаты/);
await page.screenshot({ path: SHOTS + '/analytics.png', fullPage: true }); ok('аналитика нақты деректерден');
await nav(page, 'license'); await page.click('text=Соңғы күн'); await page.click('[data-date="2031-01-01"]');
assert.match(await page.innerText('[role=dialog]'), /Мерзім аяқталды[\s\S]*100,0%/); await page.keyboard.press('Escape'); ok('права: соңғы күн');
// Көшіру
await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
await nav(page, 'archive'); await page.click('button:has-text("Бәрін көшіру")');
const clip = await page.evaluate(() => navigator.clipboard.readText());
assert.ok(clip.length > 20 && /\d{2}\.\d{2}\.2027/.test(clip)); assert.match(await page.innerText('main'), /жазба көшірілді/); ok('заметкаларды бірге көшіру');
await page.locator('[data-pick]').first().check(); await page.click('button:has-text("Таңдалғанын көшіру (1)")');
const one = await page.evaluate(() => navigator.clipboard.readText()); assert.ok(one.length > 10 && one.length <= clip.length); await page.click('button:text-is("Белгіні алу")'); ok('таңдалған заметканы көшіру');
// Мақсат чек-листі
await nav(page, 'goals'); await page.evaluate(() => 0);
await page.setViewportSize({ width: 390, height: 800 });
await nav(page, 'dashboard');
assert.equal(await page.locator('[data-fold]').count(), 0); await page.locator('[data-more]').scrollIntoViewIfNeeded(); await page.screenshot({ path: (process.env.SHOTS || '/tmp') + '/fold.png' });
await unfold();
const gl = page.locator('[data-goal]').first();
assert.ok(await page.locator('[data-goal]').count() > 0, 'бас бетте мақсат бар');
await gl.locator('button:has-text("Чек-лист")').click();
await gl.locator('#task-title').fill('Чек пункті ' + 'ұзынсөз'.repeat(20)); await gl.locator('#task-due').fill('2027-03-05'); await gl.locator('#task-title').press('Enter');
await gl.locator('textarea[aria-label^="Комментарий"]').last().fill('менің комментарийім');
await page.waitForTimeout(900); await page.reload(); await unfold(); await page.waitForSelector('[data-goal]');
await gl.locator('button:has-text("Чек-лист")').click();
assert.equal(await gl.locator('textarea[aria-label^="Комментарий"]').last().inputValue(), 'менің комментарийім');
assert.equal(await gl.locator('input[aria-label="Мерзімі"]').last().inputValue(), '2027-03-05');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'көлденең шығып тұр'); ok('мақсат чек-листі: дата, комментарий, телефон енінде сыяды');
await page.setViewportSize({ width: 1280, height: 800 });
await nav(page, 'settings'); assert.equal(await page.locator('button:has-text("Құқықтар күнтізбесін ашу")').count(), 0); await nav(page, 'license');
assert.equal(await page.locator('aside >> text=Құқықтар күнтізбесі').count(), 0); ok('құқықтар күнтізбесі баптаулар ішінде');
// 5. Экспорт / импорт
await nav(page, 'settings');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Шифрсыз файл")')]);
const backup = await dl.path();
const fresh = await open();
await nav(fresh.page, 'settings');
await fresh.page.setInputFiles('#import', backup); await fresh.page.click('button:text-is("Біріктіру")');
await nav(fresh.page, 'archive'); assert.equal(await fresh.page.locator('[data-entry]').count(), 1);
await nav(fresh.page, 'kaizen/library'); assert.match(await fresh.page.innerText('main'), /Как рано вставать/);
await fresh.ctx.close(); ok('экспорт және басқа құрылғыға импорт');
// 6. Офлайн
await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
await ctx.setOffline(true); await page.reload(); await page.waitForSelector('h1');
await nav(page, 'calendar/2027-03-01'); await page.fill('#entry-text', 'офлайн жазба'); await page.waitForTimeout(600); await page.reload(); await page.waitForSelector('#entry-text');
assert.equal(await page.inputValue('#entry-text'), 'офлайн жазба'); await ctx.setOffline(false); ok('интернетсіз ашылады және сақтайды');

// Себет, авто-көшірме
await nav(page, 'calendar/2027-03-01'); await page.click('[role=dialog] >> button:has-text("Жою")'); await page.click('text=Растау: өшіру');
await nav(page, 'settings'); await page.reload(); await page.waitForSelector('[data-trash]');
await page.click('[data-trash]:has-text("офлайн жазба") >> text=Қалпына келтіру');
await nav(page, 'calendar/2027-03-01'); assert.equal(await page.inputValue('#entry-text'), 'офлайн жазба'); ok('себеттен қалпына келтіру');
await nav(page, 'settings');
await page.click('text=Осы күйге қайтару'); await page.click('text=Растау: қайтару'); await page.waitForSelector('text=Артық жазбалар себетте'); ok('авто-көшірмеден қайтару');
await nav(page, 'dashboard'); assert.ok(!(await page.innerText('main')).includes('Құқықтар')); ok('басты бетте құқықтар жоқ');

// Ескі нұсқадағы база (v1) жаңартылғанда дерек өшпейді
const up = await browser.newContext({ serviceWorkers: 'block' }); const u = await up.newPage();
await u.goto(URL_ + 'blank');
await u.evaluate(() => new Promise((ok) => { const r = indexedDB.open('tasbolat-os', 1); r.onupgradeneeded = () => r.result.createObjectStore('records', { keyPath: 'id' });
  r.onsuccess = () => { const tx = r.result.transaction('records', 'readwrite'); tx.objectStore('records').put({ id: 'entry:2027-02-02', kind: 'entry', data: { date: '2027-02-02', text: 'ескі дерек', fields: {} }, deleted: false, updatedAt: 1, dirty: true }); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
await u.goto(URL_ + '#/archive'); await u.waitForSelector('text=ескі дерек'); await up.close(); ok('база жаңартылғанда дерек сақталды');

// 9. Бір күнге бірнеше жазба
await nav(page, 'calendar/2027-04-10'); await page.fill('#entry-text', 'бірінші'); await page.waitForTimeout(500);
await page.click('text=Тағы жазба қосу'); await page.selectOption('#entry-type', 'Жеңіс'); await page.fill('#entry-text', 'екінші'); await page.waitForTimeout(500);
assert.equal(await page.locator('[data-day-entry]').count(), 1); await nav(page, 'archive'); await page.fill('#search', 'інші'); assert.equal(await page.locator('[data-entry="2027-04-10"]').count(), 2); ok('бір күнге бірнеше жазба');
// Қайталанатын әрекеттер блогы алып тасталды
await nav(page, 'calendar'); await page.click('text=2027 жыл'); assert.equal(await page.locator('text=Қайталанатын әрекеттер').count(), 0); ok('қайталанатын әрекеттер блогы жоқ');
// Стратегия
await nav(page, 'strategy/old'); assert.match(await page.innerText('main'), /Действия без стратегии/);
for (let i = 0; i < 4; i++) await page.click('text=Келесі →');
await page.fill('#st-p0', 'Кәсіпкер'); await page.click('text=Тармақ қосу'); await page.waitForTimeout(600); await page.reload(); await page.waitForSelector('h1');
await page.selectOption('#section-select', 'be').catch(async () => page.click('nav >> text=Мен кім болғым келеді?'));
assert.equal(await page.inputValue('#st-p0'), 'Кәсіпкер'); assert.equal(await page.locator('textarea[id^=st-]').count(), 4); ok('стратегия сақталады, тармақ қосылады');
// Mind Map
await nav(page, 'strategy/old/map'); await page.waitForSelector('[data-node="node:b11"]');
assert.equal(await page.locator('[data-node]').count(), 13);
await page.click('[data-node="node:b0"]'); await page.click('button:has-text("Түйін")'); await page.fill('#node-text', 'Үй алу'); assert.equal(await page.locator('[data-node]').count(), 14);
const node = page.locator('[data-node]:has-text("Үй алу")'); const before = await node.getAttribute('transform'); await page.locator('svg[data-map]').scrollIntoViewIfNeeded(); await page.click('[aria-label="Бәрін көрсету"]'); const box = await node.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 90, { steps: 5 }); await page.mouse.up();
const after = await node.getAttribute('transform'); assert.notEqual(before, after);
const edges = await page.locator('[data-edge]').count(); await page.click('button:has-text("Байланыстыру")'); await page.click('[data-node="node:b7"]'); assert.equal(await page.locator('[data-edge]').count(), edges + 1);
await page.reload(); await page.waitForSelector('[data-node]:has-text("Үй алу")'); assert.equal(await page.locator('[data-node]:has-text("Үй алу")').getAttribute('transform'), after);
await page.screenshot({ path: SHOTS + '/map.png' });
await page.click('[data-node]:has-text("Үй алу")'); await page.click('button:text-is("Жою")'); assert.equal(await page.locator('[data-node]').count(), 13); ok('Mind Map: қосу, жылжыту, байланыстыру, өңдеу, жою, сақтау');
// CSV / Markdown
await nav(page, 'analytics/archive');
for (const [sec, fmt, re] of [['notes', 'CSV', /бірінші/], ['strategy', 'Markdown', /Кәсіпкер/]]) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-export=${sec}] >> text=${fmt}`)]);
  assert.match(await readFile(await d.path(), 'utf8'), re);
}
ok('CSV және Markdown экспорты');
await nav(page, 'cycle/1'); assert.match(await page.innerText('main'), /01\.01\.2027 – 03\.01\.2027/); ok('жыл шекарасы ашық көрсетіледі');

// 7. Синхрондау: Supabase API-дің имитациясы, артында нағыз SQL схема мен RLS
const pg = await db();
const UID = '00000000-0000-0000-0000-00000000000a', SB = 'https://test.supabase.co';
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 't@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const jwt = ['{"alg":"HS256"}', JSON.stringify({ sub: UID, role: 'authenticated', exp: 4e9 }), 'x'].map((s) => Buffer.from(s).toString('base64url')).join('.');
const mock = async (route) => {
  const req = route.request(), u = new URL(req.url());
  const reply = (body, status = 200) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: JSON.stringify(body) });
  if (req.method() === 'OPTIONS') return reply({});
  if (u.pathname.startsWith('/auth/')) return reply({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4e9, user });
  if (req.method() === 'GET') {
    const sq = u.searchParams.get('seq') || 'gt.0', one = sq.startsWith('in.') && sq.match(/\d+/g).map(Number);
    const r = one ? await as(pg, UID, 'select id,kind,data,deleted,updated_at,seq from records where seq = any($1)', [one]) : await as(pg, UID, 'select id,kind,data,deleted,updated_at,seq from records where seq > $1 order by seq limit 500', [sq.slice(3)]);
    return reply(r.rows.map((x) => ({ ...x, updated_at: Number(x.updated_at), seq: Number(x.seq) })));
  }
  for (const x of req.postDataJSON()) await as(pg, UID, 'insert into records(user_id,id,kind,data,deleted,updated_at) values($1,$2,$3,$4,$5,$6) on conflict(user_id,id) do update set kind=excluded.kind,data=excluded.data,deleted=excluded.deleted,updated_at=excluded.updated_at', [x.user_id, x.id, x.kind, x.data && JSON.stringify(x.data), x.deleted, x.updated_at]);
  return reply([], 201);
};
const login = async (d) => {
  await d.ctx.route(SB + '/**', mock);
  await nav(d.page, 'settings');
  await d.page.fill('#sb-url', SB); await d.page.fill('#sb-key', 'sb_secret_abc'); await d.page.click('button:text-is("Қосу")');
  assert.ok(await d.page.isVisible('text=құпия (secret) кілт'));
  await d.page.fill('#sb-key', 'sb_publishable_test'); await d.page.click('button:text-is("Қосу")');
  await d.page.waitForSelector('#email'); await d.page.fill('#email', 't@example.com'); await d.page.fill('#password', 'secret123'); await d.page.click('button:text-is("Кіру")');
  await d.page.waitForSelector('#sync-status:has-text("жіберілмеген: 0"):has-text("Соңғы")');
};
const d1 = await open({ serviceWorkers: 'block' }), d2 = await open({ serviceWorkers: 'block' });
await nav(d1.page, 'calendar/2027-05-05'); await d1.page.fill('#entry-text', '1-құрылғыдан'); await d1.page.keyboard.press('Escape');
await login(d1); await login(d2);
await nav(d2.page, 'calendar/2027-05-05'); assert.equal(await d2.page.inputValue('#entry-text'), '1-құрылғыдан'); ok('синхрондау: 1 → 2');
const push = async (d) => { await d.page.waitForTimeout(5200); };
await d2.ctx.setOffline(true); await d2.page.fill('#entry-text', '2-де офлайн өзгертілді'); await d2.page.waitForTimeout(800);
await d2.ctx.setOffline(false); await push(d2);
await nav(d1.page, 'settings'); await d1.page.click('button:has-text("Синхрондау")'); await d1.page.waitForTimeout(800);
await nav(d1.page, 'calendar/2027-05-05'); assert.equal(await d1.page.inputValue('#entry-text'), '2-де офлайн өзгертілді'); ok('синхрондау: офлайн өзгеріс кейін жетеді');
await d1.page.click('[role=dialog] >> button:has-text("Жою")'); await d1.page.click('text=Растау: өшіру'); await push(d1);
await nav(d2.page, 'settings'); await d2.page.click('button:has-text("Синхрондау")'); await d2.page.waitForTimeout(800);
await nav(d2.page, 'archive'); assert.equal(await d2.page.locator('[data-entry]').count(), 0); ok('синхрондау: өшіру де таралады');

// Зиянды әдеттер
{
  const h = await open({ serviceWorkers: 'block', timezoneId: 'Asia/Aqtobe' });
  const p = h.page;
  await p.clock.install({ time: new Date('2027-01-31T21:00:00+05:00') });
  await p.reload(); await p.waitForSelector('h1');
  await nav(p, 'habits'); await p.click('main button:text-is("Зиянды")');
  const add = async (title, cost) => {
    await p.click('button:has-text("Әдет қосу")'); await p.fill('#q-title', title); await p.click('[data-icon="🥤"]'); await p.click('[data-color="#dc2626"]');
    await p.fill('#q-date', '2027-01-01'); await p.fill('#q-time', '09:00'); if (cost) await p.fill('#q-cost', cost); await p.click('button:text-is("Сақтау")');
  };
  await add('Coca-Cola', '700'); await add('Темекі', '');
  const cola = p.locator('[data-quit="Coca-Cola"]');
  assert.match(await cola.innerText(), /30 күн 12 сағ 0 мин/); assert.match((await cola.innerText()).replace(/\s/g, ' '), /21 000 ₸/);
  await p.clock.fastForward('01:00:00'); assert.match(await cola.innerText(), /30 күн 13 сағ/); ok('әдет: қосу, иконка мен түс, таймер, үнем 700×30');
  await p.reload(); await p.waitForSelector('[data-quit="Coca-Cola"]'); assert.equal(await p.locator('[data-quit]').count(), 2);
  await p.locator('[data-quit="Темекі"] [aria-label="Жоғары жылжыту"]').click();
  assert.equal(await p.locator('[data-quit]').first().getAttribute('data-quit'), 'Темекі'); ok('әдет: қайта ашқанда сақталады, реті өзгереді');
  await p.locator('[data-quit="Coca-Cola"] button').first().click();
  await p.fill('#n-text', 'Бүгін тоқтаттым'); await p.click('button:has-text("Жазба қосу")');
  await p.click('[data-note] [aria-label="Өңдеу"]'); await p.fill('#e-text', 'Өзгертілген жазба'); await p.click('button:text-is("Дайын")');
  await p.reload(); await p.waitForSelector('[data-note]'); assert.match(await p.innerText('[data-note]'), /Өзгертілген жазба/); ok('әдет: жазба сақталады және өңделеді');
  await p.click('button:has-text("Өңдеу")'); await p.fill('#q-cost', '1000'); await p.click('button:text-is("Сақтау")');
  await p.waitForSelector('[data-chart]'); assert.match((await p.innerText('main')).replace(/\s/g, ' '), /21 000 ₸[\s\S]*365 000 ₸/); ok('әдет: жаңа шығын бұрынғы есепті өзгертпейді');
  await p.click('button:has-text("Қайта бастау")'); await p.fill('#r-date', '2027-01-21'); await p.fill('#r-time', '09:00'); await p.fill('#r-reason', 'Қонақта болдым'); await p.click('button:has-text("Растау: қайта бастау")');
  assert.equal(await p.locator('[data-run]').count(), 2);
  const runs = await p.locator('[data-run]').allInnerTexts(); assert.match(runs[0], /20 күн/); assert.match(runs[0], /Қонақта болдым/); assert.match(runs[1], /10 күн/);
  assert.equal(await p.locator('[data-note]').count(), 1); ok('әдет: қайта бастағанда тарих пен жазба сақталады');
  await p.screenshot({ path: SHOTS + '/q2.png', fullPage: true });
  await p.click('button:has-text("Архивке жіберу")'); await p.waitForSelector('text=Архив (1)');
  await p.locator('[data-quit="Coca-Cola"] button').first().click(); await p.click('button:has-text("Архивтен қайтару")');
  await p.waitForSelector('[data-quit="Coca-Cola"]'); assert.equal(await p.locator('text=Архив (1)').count(), 0); ok('әдет: архивтен қалпына келеді');
  await p.locator('[data-quit="Темекі"] button').first().click(); await p.click('button:has-text("Себетке жою")'); await p.click('button:has-text("Растау: себетке")');
  await p.click('[data-qtrash] button'); await p.waitForSelector('[data-quit="Темекі"]'); ok('әдет: себеттен қалпына келеді');
  await p.click('button:text-is("Рус")'); assert.ok(await p.isVisible('h1:has-text("Вредные привычки")')); await p.click('button:text-is("Қаз")');
  await h.ctx.setOffline(true); await add('Офлайн әдет', ''); await p.waitForSelector('[data-quit="Офлайн әдет"]'); await h.ctx.setOffline(false); ok('әдет: интернетсіз қосылады, орысша ауысады');
  await p.setViewportSize({ width: 375, height: 740 }); await noOverflow(p, 'habits'); await p.screenshot({ path: SHOTS + '/q1.png' });
  await p.locator('[data-quit="Coca-Cola"] button').first().click(); await p.waitForSelector('[data-run]'); await noOverflow(p, 'habit detail'); ok('әдет: телефонда көлденең шықпайды');
  await h.ctx.close();
  // құрылғылар арасында
  const a = await open({ serviceWorkers: 'block' }), b = await open({ serviceWorkers: 'block' });
  await nav(a.page, 'kaizen/quit'); await a.page.click('button:has-text("Әдет қосу")'); await a.page.fill('#q-title', 'Синхрон әдет'); await a.page.fill('#q-cost', '500'); await a.page.click('button:text-is("Сақтау")');
  await login(a); await login(b);
  await nav(b.page, 'kaizen/quit'); await b.page.waitForSelector('[data-quit="Синхрон әдет"]'); ok('әдет: басқа құрылғыға синхрондалады');
  await a.ctx.close(); await b.ctx.close();
}

// Жеке Конституция
{
  const h = await open({ serviceWorkers: 'block' });
  const p = h.page;
  const save = async () => { await p.click('button:text-is("Сақтау")'); await p.waitForSelector('[data-view]'); };
  const add = async (type, title, fill) => { await nav(p, 'constitution'); await p.click('button:has-text("Материал қосу")'); await p.selectOption('#m-type', type); await p.fill('#m-title', title); await fill?.(); await save(); };
  await add('law', 'Здоровье важнее', async () => { await p.fill('#m-text', 'Сон и питание не переносить'); await p.click('[data-sphere="health"]'); await p.click('[data-sphere="discipline"]'); });
  await add('rule', 'Эмоциональный голод', async () => { await p.fill('#m-text', 'Сначала понять, голоден ли я'); await p.fill('#m-tags', 'вечер, привычка'); });
  await add('algorithm', 'Как избежать переедания', async () => {
    await p.fill('#m-when', 'После работы уставший'); for (const [i, v] of ['Выпить воды', 'Подождать 10 минут', 'Приготовить белок'].entries()) { await p.click('button:has-text("Қадам қосу")'); await p.fill('#m-step-' + i, v); }
  });
  ok('конституция: заң, ереже, алгоритм қосылады');
  await p.fill('#l-search', 'голод'); await p.click('[data-option="Эмоциональный голод"]'); await p.waitForSelector('[data-link="Эмоциональный голод"]');
  await p.click('[data-link="Эмоциональный голод"] button'); await p.waitForSelector('[data-link="Как избежать переедания"]'); ok('конституция: байланыс екі жағынан көрінеді');
  await p.click('button:has-text("Өңдеу")'); await p.fill('#m-text', 'Жаңа мәтін: квиноа'); await save();
  await p.waitForSelector('[data-diff="text"]'); assert.match(await p.innerText('[data-diff="text"]'), /голоден[\s\S]*квиноа/);
  await p.click('button:has-text("Ескі нұсқаны қалпына келтіру")'); await p.click('button:has-text("Растау: қалпына келтіру")');
  assert.match(await p.innerText('[data-view]'), /голоден/); assert.match(await p.innerText('main'), /Өзгерістер тарихы \(2\)/); ok('конституция: тарих, салыстыру, нұсқаны қайтару');
  await nav(p, 'constitution'); const res = () => p.locator('[data-results] [data-mat]');
  await p.fill('#c-search', 'белок'); assert.equal(await res().count(), 1);
  await p.fill('#c-search', 'привычка'); assert.equal(await res().count(), 1);
  await p.fill('#c-search', 'дисциплина'); assert.equal(await res().count(), 1);
  await p.fill('#c-search', 'Переедание'); assert.ok((await res().count()) >= 1); ok('конституция: мәтін, тег, сала бойынша іздеу');
  await nav(p, 'constitution/ask'); await p.fill('#c-ask', 'Пришёл домой после работы уставший, хочется много есть');
  await p.waitForSelector('[data-suggest] [data-mat="Как избежать переедания"]'); await p.screenshot({ path: SHOTS + '/c3.png' }); ok('конституция: «Не істеуім керек?»');
  await nav(p, 'constitution'); await p.click('button:has-text("Тазарту")');
  await p.locator('[data-mat="Здоровье важнее"] button').first().click(); await p.click('button:has-text("Архивке")'); await nav(p, 'constitution'); await p.click('[data-cat="archive"]');
  assert.equal(await res().count(), 1); await res().locator('button').first().click(); await p.click('button:has-text("Архивтен қайтару")'); ok('конституция: архив және қайтару');
  await p.click('button:text-is("Жою")'); await p.click('button:has-text("Растау: себетке")'); await p.click('[data-mtrash] button'); await nav(p, 'constitution'); await p.click('button:has-text("Тазарту")').catch(() => {});
  await p.waitForSelector('[data-mat="Здоровье важнее"]'); ok('конституция: жою және себеттен қайтару');
  await h.ctx.setOffline(true); await add('insight', 'Офлайн инсайт'); await h.ctx.setOffline(false);
  await p.reload(); await p.waitForSelector('[data-view]'); assert.match(await p.innerText('[data-view]'), /Офлайн инсайт/); ok('конституция: интернетсіз сақталады');
  await nav(p, 'constitution'); await p.screenshot({ path: SHOTS + '/c1.png', fullPage: true });
  await p.click('button:text-is("Рус")'); assert.ok(await p.isVisible('text=Личная Конституция: готовые')); await p.click('button:text-is("Қаз")');
  await p.setViewportSize({ width: 375, height: 740 });
  for (const r of ['constitution', 'constitution/ask', 'constitution/new/algorithm']) { await nav(p, r); await noOverflow(p, r); }
  await nav(p, 'constitution'); await p.screenshot({ path: SHOTS + '/c2.png' });
  await p.locator('[data-mat="Как избежать переедания"] button').first().click(); await p.waitForSelector('[data-view]'); await noOverflow(p, 'material'); ok('конституция: телефонда дұрыс көрінеді');
  await h.ctx.close();
  const d1 = await open({ serviceWorkers: 'block' }), d2 = await open({ serviceWorkers: 'block' });
  await nav(d1.page, 'constitution/new'); await d1.page.fill('#m-title', 'Синхрон ереже'); await d1.page.click('button:text-is("Сақтау")');
  await login(d1); await login(d2); await nav(d2.page, 'constitution'); await d2.page.waitForSelector('[data-mat="Синхрон ереже"]'); ok('конституция: басқа құрылғыға синхрондалады');
  await d1.ctx.close(); await d2.ctx.close();
}

// Доска контроля: тізімді импорттау (жеке файл болса ғана)
if (process.env.BOARD) {
  const h = await open({ serviceWorkers: 'block', viewport: { width: 375, height: 740 } });
  const p = h.page;
  for (let i = 0; i < 2; i++) { await nav(p, 'settings'); await p.setInputFiles('#import', process.env.BOARD); await p.click('button:text-is("Біріктіру")'); }
  await nav(p, 'board'); assert.equal(await p.locator('[data-card]').count(), 65);
  await nav(p, 'dashboard'); assert.equal(await p.locator('[data-zone]').count(), 0);
  await noOverflow(p, 'home'); await nav(p, 'constitution');
  for (const [z, n] of [['system', 22], ['people', 12], ['health', 18], ['license', 9], ['money', 4]]) assert.equal(await p.locator(`[data-zone=${z}] [data-card]`).count(), n);
  await noOverflow(p, 'board'); await p.screenshot({ path: SHOTS + '/board.png' });
  await p.fill('[aria-label="Жаңа бөлім атауы"]', 'Жаңа бөлім'); await p.click('form:has([aria-label="Жаңа бөлім атауы"]) button');
  assert.equal(await p.locator('[data-zone]').count(), 6); await p.reload(); await p.waitForSelector('[data-board]'); assert.equal(await p.locator('[data-zone]').count(), 6);
  const z = p.locator('[data-zone]:has(summary:has-text("Жаңа бөлім"))');
  await nav(p, 'constitution'); await z.locator('button:text-is("Атын өзгерту")').click(); await z.locator('input').fill('Жаңа атау'); await z.locator('button:text-is("Сақтау")').click();
  const z2 = p.locator('[data-zone]:has(summary:has-text("Жаңа атау"))'); assert.equal(await z2.count(), 1);
  await z2.locator('button:has-text("Бөлімді өшіру")').click(); await z2.locator('button:has-text("Растау")').click();
  assert.equal(await p.locator('[data-zone]').count(), 5); assert.equal(await p.locator('[data-card]').count(), 65); await noOverflow(p, 'zones'); ok('тақта: өз бөлімін ашу, атын өзгерту, өшіру');
  await p.fill('#c-search', 'Кола'); assert.ok((await p.locator('[data-results] [data-mat]').count()) >= 2);
  await p.locator('[data-results] [data-mat] button').first().click(); await p.waitForSelector('[data-view]');
  ok('доска контроля: 65 карточка, қайта импортта дубликат жоқ'); await h.ctx.close();
}

// Финал: жауып қайта ашу, екі құрылғы арасында, барлық батырма, экран өлшемдері
{
  const dir = await (await import('node:fs/promises')).mkdtemp('/tmp/tos-');
  const launch = async () => { const c = await chromium.launchPersistentContext(dir, { viewport: { width: 375, height: 740 } }); const p = c.pages()[0] ?? await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(URL_); await p.waitForSelector('h1'); return { c, p }; };
  let a = await launch();
  await nav(a.p, 'calendar/2027-07-07'); await a.p.fill('#entry-text', 'жауып ашу сынағы'); await a.p.waitForTimeout(800); await a.c.close();
  for (let i = 0; i < 3; i++) { a = await launch(); await nav(a.p, 'calendar/2027-07-07'); assert.equal(await a.p.inputValue('#entry-text'), 'жауып ашу сынағы'); await a.p.reload(); await a.p.waitForSelector('h1'); await a.c.close(); }
  ok('жауып қайта ашу (3 рет) және жаңарту: дерек орнында');

  const phone = await open({ serviceWorkers: 'block', viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }), laptop = await open({ serviceWorkers: 'block' });
  await login(phone); await login(laptop);
  const pull = async (d) => { await nav(d.page, 'settings'); await d.page.click('button:has-text("Синхрондау")'); await d.page.waitForTimeout(900); };
  const read = async (d) => { await nav(d.page, 'calendar/2027-08-08'); const v = await d.page.inputValue('#entry-text'); await d.page.keyboard.press('Escape'); return v; };
  const write = async (d, v) => { await nav(d.page, 'calendar/2027-08-08'); await d.page.fill('#entry-text', v); await d.page.waitForTimeout(600); await d.page.keyboard.press('Escape'); };
  await write(phone, 'телефоннан'); await push(phone); await pull(laptop); assert.equal(await read(laptop), 'телефоннан');
  await write(laptop, 'ноутбуктан өзгертілді'); await push(laptop); await pull(phone); assert.equal(await read(phone), 'телефоннан'.length ? 'ноутбуктан өзгертілді' : ''); ok('телефон → ноутбук → телефон');
  // екеуі де интернетсіз өзгертеді: кейінгісі қалады, алдыңғысы сақталған нұсқаларда
  await phone.ctx.setOffline(true); await laptop.ctx.setOffline(true);
  await write(phone, 'офлайн: телефон'); await laptop.page.waitForTimeout(50); await write(laptop, 'офлайн: ноутбук');
  await laptop.ctx.setOffline(false); await push(laptop); await phone.ctx.setOffline(false); await push(phone); await pull(phone); await pull(laptop);
  assert.equal(await read(phone), 'офлайн: ноутбук'); assert.equal(await read(laptop), 'офлайн: ноутбук');
  await nav(phone.page, 'settings'); assert.match(await phone.page.innerText('main'), /офлайн: телефон/); ok('қақтығыс: ештеңе жоғалмайды');
  await phone.ctx.close(); await laptop.ctx.close();

  // барлық беттегі батырмаларды басып шығу (файл терезесін ашатын және өшіретіндерден басқа)
  const all = await open({ serviceWorkers: 'block', viewport: { width: 375, height: 740 } });
  const q = all.page; q.on('download', () => {});
  await nav(q, 'settings'); await q.setInputFiles('#import', backup); await q.click('button:text-is("Біріктіру")');
  const routes = ['dashboard', 'calendar', 'calendar/2027', 'kaizen', 'kaizen/problems', 'kaizen/stats', 'kaizen/library', 'kaizen/2027-01-15', 'archive', 'strategy', 'strategy/board', 'strategy/map', 'strategy/review', 'strategy/old', 'strategy/old/map', 'strategy/old/history', 'goals', 'goals/tasks', 'cycle/1', 'license', 'analytics', 'analytics/archive', 'settings', 'kaizen/quit', 'constitution', 'constitution/ask', 'constitution/new'];
  let clicks = 0;
  for (const r of routes) {
    for (let i = 0; i < 40; i++) {
      await nav(q, 'x'); await nav(q, r);
      const btns = q.locator('main button:visible:enabled, main summary:visible');
      if (i >= await btns.count()) break;
      const text = await btns.nth(i).innerText().catch(() => '');
      if (/Импорттау|Жою|өшіру|Шығу|қайтару/i.test(text)) continue;
      await btns.nth(i).click({ timeout: 3000 }).then(() => clicks++, () => errors.push(`${r}: басылмады «${text}»`));
      await q.keyboard.press('Escape');
      assert.ok(await q.locator('main h1').count(), `${r}: бет бос қалды «${text}»`);
    }
  }
  ok(`батырмалар: ${clicks} басылды, ${routes.length} бет`);
  const small = [];
  for (const [w, h] of [[320, 640], [375, 740], [430, 900], [768, 1024], [1280, 800], [1920, 1080]]) {
    await q.setViewportSize({ width: w, height: h });
    for (const r of routes) {
      await nav(q, r); await noOverflow(q, `${r} @${w}`);
      if (w === 375) small.push(...await q.evaluate((r) => [...document.querySelectorAll('main button')].filter((b) => { const x = b.getBoundingClientRect(); return x.width && (x.height < 28 || x.width < 28) && !b.closest('.day, [data-date]'); }).map((b) => `${r}:${b.textContent.trim().slice(0, 20)}`), r));
    }
  }
  ok('экран өлшемдері 320–1920: көлденең шығу жоқ'); console.log('кіші батырмалар:', [...new Set(small)].slice(0, 20).join(' | '));
  await all.ctx.close();
}

// 8. iPhone өлшемі
const m = await open({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
await nav(m.page, 'settings'); await m.page.setInputFiles('#import', backup); await m.page.click('button:text-is("Біріктіру")');
for (const h of ['dashboard', 'license', 'calendar', 'archive', 'kaizen', 'kaizen/problems', 'kaizen/stats', 'kaizen/library', 'kaizen/2027-01-15', 'goals', 'goals/tasks', 'cycle/1', 'strategy', 'strategy/board', 'strategy/map', 'strategy/review', 'strategy/old', 'strategy/old/map', 'strategy/old/history', 'analytics', 'analytics/archive', 'settings', 'kaizen/quit', 'constitution', 'constitution/ask', 'constitution/new', 'board']) { await nav(m.page, h); await noOverflow(m.page, h); }
await nav(m.page, 'dashboard'); await m.page.screenshot({ path: SHOTS + '/m1.png' });
await nav(m.page, 'calendar/2027-01-15'); await noOverflow(m.page, 'entry'); await m.page.screenshot({ path: SHOTS + '/m2.png' });
await nav(m.page, 'kaizen/2027-01-15'); await m.page.screenshot({ path: SHOTS + '/m3.png' });
await nav(m.page, 'settings'); await m.page.click('button:text-is("Қараңғы")'); await nav(m.page, 'calendar'); await m.page.screenshot({ path: SHOTS + '/m4.png' });
ok('375px: бірде-бір бет көлденең шықпайды');
assert.deepEqual(errors, []); ok('консольде қате жоқ');
await browser.close(); server.close(); process.exit(0);
