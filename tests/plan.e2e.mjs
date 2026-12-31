// Стратегия: доска мен карта бір дерек (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8814, r));
const URL_ = 'http://localhost:8814/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const ok = (t) => console.log('✓ plan:', t), item = (id, d) => rec('sitem', id, { order: 1, ...d });
const records = [rec('strat', 'main', { start: '2026-12-31' }),
  item('m', { title: 'Миссия мәтіні', places: ['mission'] }), item('b1', { title: 'Адал басшы', places: ['b'], ask: 'be' }),
  item('g1', { title: 'Қаржы қоры', places: ['y1'], ask: 'have', status: 'progress', areas: ['Қаржы'], order: 2 }), item('g2', { title: 'Бірінші тармақ', places: ['y1'], parentId: 'sitem:g1', order: 3 }),
  item('g3', { title: 'Үшінші жылғы мақсат', places: ['y3'], order: 4 }), item('g4', { title: 'Күнде оқу', places: ['y1', 'y2', 'y3', 'y4', 'y5'], order: 5 }),
  item('d1', { title: '2028 жылдың соңына дейін ағылшынша сөйлеу', places: ['y2'], due: '2028-12-28', order: 6 }), item('d2', { title: '2029 жылдың соңына дейін ағылшынша сөйлеу', places: ['y3'], due: '2028-12-28', order: 7 })];
writeFileSync('/tmp/plan.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const flat = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const recs = (p) => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result.transaction('records').objectStore('records').getAll(); s.onsuccess = () => { q.result.close(); r(s.result.filter((x) => x.kind === 'sitem' && !x.deleted).map((x) => ({ id: x.id, ...x.data }))); }; }; }));
const saved = async (p, t) => { await p.waitForTimeout(450); return (await recs(p)).filter((x) => x.title === t); };
const load = async (p) => { await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/plan.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(300); };
const to = async (p, t) => { await p.goto(URL_ + '#/strategy' + (t ? '/' + t : '')); await p.waitForSelector('h1:has-text("Стратегия")'); };
const col = (p, id) => p.locator(`[data-column="${id}"]`), node = (p, t) => p.locator(`[data-map] [data-node]:has-text("${t}")`);
const words = (s) => s.replace(/\s+/g, ' ');

// ── ноутбук ──
const p = await open({ viewport: { width: 1360, height: 850 } });
await to(p, ''); assert.match(await p.innerText('main'), /Алдымен миссияңызды жазыңыз/); await p.screenshot({ path: SHOTS + '/plan-empty.png', fullPage: true });
await load(p); await p.goto(URL_ + '#/settings'); await p.click('text=Стратегияны ашу'); await p.waitForSelector('[data-dates]');
assert.match(words(await p.innerText('[data-dates]')), /31\.12\.2026 5 жыл қалды 31\.12\.2031/); await p.click('text=Басталу күні'); await p.fill('#strat-start', '2027-02-01'); assert.match(await p.innerText('[data-dates]'), /01\.02\.2027[\s\S]*01\.02\.2032/); await p.fill('#strat-start', '2026-12-31');
await p.locator('button:has-text("Сұрақтарға жауап беру (0/12)")').click(); await p.locator('#sitem-q-a-0').fill('Қазіргі жағдай жауабы'); await p.waitForTimeout(100);
await p.click('[data-point=b] [data-ask=have] >> text=Мақсат қосу'); await p.locator('[data-point=b] [data-ask=have] textarea, [data-point=b] [data-ask=have] input').first().fill('Үй'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
await p.waitForTimeout(200); await p.screenshot({ path: SHOTS + '/plan-overview.png', fullPage: true }); assert.ok(await flat(p)); ok('шолу, мерзім, А мен Б');

// 2. Доскадан қосу → картада
await p.click('main button:has-text("Доска")'); await p.waitForSelector('[data-plan-board]'); assert.equal(await p.locator('[data-column]').count(), 11); assert.match(await col(p, 'y1').innerText(), /1-жыл\s+31\.12\.2027 дейін[\s\S]*Кем я хочу стать\?[\s\S]*Что я хочу иметь\?[\s\S]*Чем я хочу заниматься\?/);
assert.match(await col(p, 'a').innerText(), /Қазіргі жағдай жауабы/); assert.match(await col(p, 'b').innerText(), /Үй/);
await p.locator('[data-col="y1?do"]').getByText('Карточка қосу').click(); await p.locator('[data-col="y1?do"] textarea').fill('Доскадан қосылған'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
await p.screenshot({ path: SHOTS + '/plan-board.png' });
await to(p, 'map'); await node(p, 'Доскадан қосылған').waitFor(); const id1 = (await saved(p, 'Доскадан қосылған'))[0].id; assert.equal((await saved(p, 'Доскадан қосылған'))[0].ask, 'do'); assert.equal(await node(p, 'Доскадан қосылған').getAttribute('data-id'), id1); ok('доска → карта, ID бірдей');
// 3. Картадан қосу → доскада
await p.click('[data-map-panel] button:has-text("Толық ашу")'); await p.click('[role=dialog] button[aria-label="Жабу"]').catch(() => p.keyboard.press('Escape')); await p.click('button:has-text("Тармақ")'); await p.fill('#map-title', 'Картадан қосылған'); await node(p, 'Картадан қосылған').waitFor();
await p.screenshot({ path: SHOTS + '/plan-map.png' });
const m1 = (await saved(p, 'Картадан қосылған'))[0]; assert.equal(m1.parentId, id1); assert.equal(m1.ask, 'do'); assert.deepEqual(m1.places, ['y1']);
await to(p, 'board'); assert.match(words(await col(p, 'y1').innerText()), /↳ Доскадан қосылған Картадан қосылған/); ok('карта → доска, негізгісі сақталады');
// 4. Екі жақтан өңдеу
await p.click(`[data-card="${m1.id}@y1"]`); await p.fill('#si-title', 'Доскада өзгерді'); await p.fill('#si-desc', 'Толық мәтін'); await p.selectOption('#si-status', 'done'); await p.fill('#si-due', '2027-06-01'); await p.click('[role=dialog] button:has-text("Картада көрсету")');
await node(p, 'Доскада өзгерді').waitFor(); assert.equal(await p.inputValue('#map-title'), 'Доскада өзгерді'); assert.equal(await p.inputValue('[aria-label="Түйін күйі"]'), 'done');
await p.fill('#map-title', 'Картада өзгерді'); await p.selectOption('[aria-label="Түйін күйі"]', 'progress'); await to(p, 'board'); assert.match(await col(p, 'y1').innerText(), /Картада өзгерді/); { const [x] = await saved(p, 'Картада өзгерді'); assert.deepEqual([x.status, x.desc, x.due, x.id], ['progress', 'Толық мәтін', '2027-06-01', m1.id]); } ok('екі жақтан өңдеу');
// 5. Жылын ауыстыру: доскада сүйреу
const drag = async (from, to, dx = 0, dy = 0) => { const a = await from.boundingBox(), b = await to.boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + 15, a.y + a.height / 2 + 8, { steps: 3 }); await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 12 }); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(120); };
await col(p, 'y1').scrollIntoViewIfNeeded(); await drag(p.locator(`[data-card="${id1}@y1"]`), p.locator('[data-col="y2?be"] [data-cards]')); assert.deepEqual([(await saved(p, 'Доскадан қосылған'))[0].ask, (await saved(p, 'Картада өзгерді'))[0].ask], ['be', 'be'], 'сұрағы да ауысады');
assert.match(words(await col(p, 'y2').innerText()), /Доскадан қосылған[\s\S]*Картада өзгерді|Картада өзгерді[\s\S]*Доскадан қосылған/, 'тармағы ілеседі'); assert.doesNotMatch(await col(p, 'y1').innerText(), /Доскадан қосылған/);
await to(p, 'map'); await node(p, 'Доскадан қосылған').waitFor(); assert.equal(await node(p, 'Доскадан қосылған').getAttribute('data-node'), 'y2|' + id1);
// картада сүйреу: басқа жылдың үстіне
await p.click('text=Бәрін жабу'); await p.click('[data-node="p:y2"]'); await p.click('[aria-label="Бәрін көрсету"]'); await p.waitForTimeout(100); await drag(node(p, 'Доскадан қосылған'), p.locator('[data-node="p:y4"]'));
assert.deepEqual((await saved(p, 'Доскадан қосылған'))[0].places, ['y4']); assert.deepEqual((await saved(p, 'Картада өзгерді'))[0].places, ['y4']); await to(p, 'board'); assert.match(await col(p, 'y4').innerText(), /Доскадан қосылған/); ok('жылын ауыстыру екі жақта');
await to(p, 'map'); await p.click('text=Бәрін жабу'); await p.click('[data-node="p:y4"]'); await p.click('[aria-label="Бәрін көрсету"]'); await p.waitForTimeout(100); await drag(node(p, 'Доскадан қосылған'), p.locator('[data-node="y4?have"]')); assert.equal((await saved(p, 'Доскадан қосылған'))[0].ask, 'have'); assert.match(await p.locator('[data-node="root"]').textContent(), /МИССИЯМиссия мәтіні/); assert.match(await p.locator('[data-node="p:y4"]').textContent(), /4-жыл31\.12\.2030 дейін/); await p.screenshot({ path: SHOTS + '/plan-map-ask.png' }); ok('картада сұрақ ауыстыру');
// иерархияны картадан өзгерту және бос жерге жылжыту
await to(p, 'map'); await p.click('text=Бәрін жабу'); for (const y of ['y1', 'y3']) await p.click(`[data-node="p:${y}"]`); await p.click('[aria-label="Бәрін көрсету"]'); await p.waitForTimeout(100);
await drag(node(p, 'Үшінші жылғы мақсат'), node(p, 'Қаржы қоры')); { const [x] = await saved(p, 'Үшінші жылғы мақсат'); assert.equal(x.parentId, 'sitem:g1'); assert.deepEqual(x.places, ['y1']); }
await p.locator('[data-toggle="p:y3"]').click(); await p.waitForTimeout(80); await drag(node(p, 'Қаржы қоры'), node(p, 'Қаржы қоры'), 0, -140); assert.ok((await saved(p, 'Қаржы қоры'))[0].dy < -20, 'орны сақталады'); await p.click('text=Ретке келтіру'); assert.equal((await saved(p, 'Қаржы қоры'))[0].dy, 0);
// байланыс картадан, доска редакторында да көрінеді
await p.click('[aria-label="Бәрін көрсету"]'); await node(p, 'Күнде оқу').first().click(); await p.click('[data-map-panel] button:has-text("Байланыс")'); await node(p, 'Қаржы қоры').click(); await p.waitForSelector('[data-link="sitem:g4>sitem:g1"]', { state: 'attached' });
await to(p, 'board'); await p.click('[data-card="sitem:g1@y1"]'); assert.match(await p.innerText('[data-links]'), /Күнде оқу/); await p.click('[data-links] >> text=алып тастау'); assert.deepEqual((await saved(p, 'Күнде оқу'))[0].links, []);
await p.locator('[role=dialog] summary').click().catch(() => {}); assert.equal(await p.locator('#si-parent option[value="sitem:g2"]').count(), 0, 'өз тармағы негізгі бола алмайды'); await p.keyboard.press('Escape'); ok('иерархия, қол орны, байланыс');
// бірнеше жылдық мақсат: бір карточка
assert.equal(await p.locator('[data-card^="sitem:g4@"]').count(), 5); await p.click('[data-card="sitem:g4@y3"]'); await p.fill('#si-title', 'Күнде 30 бет'); await p.keyboard.press('Escape'); assert.equal(await p.locator('[data-card^="sitem:g4@"]:has-text("Күнде 30 бет")').count(), 5); assert.equal((await saved(p, 'Күнде 30 бет')).length, 1); ok('көп жылдық мақсат көшірілмейді');
// 6. Жою және қайтару
const count = (await recs(p)).length; await p.click('[data-card="sitem:g1@y1"]'); await p.click('text=Карточканы жою'); await p.click('text=Бас тарту'); assert.equal((await recs(p)).length, count); await p.click('text=Карточканы жою'); await p.click('text=Тармақтарымен жою (3)');
assert.doesNotMatch(await col(p, 'y1').innerText(), /Қаржы қоры/); await p.waitForTimeout(400); assert.equal((await recs(p)).length, count - 3); await p.click('[data-undo] button'); assert.match(await col(p, 'y1').innerText(), /Қаржы қоры[\s\S]*Бірінші тармақ/);
await to(p, 'map'); await p.click('text=Бәрін жабу'); await p.click('[data-node="p:y1"]'); await p.click('[aria-label="Бәрін көрсету"]'); await node(p, 'Қаржы қоры').click(); await p.click('[data-map-panel] button:text-is("Жою")'); await p.click('text=Тек осыны жою'); assert.equal(await node(p, 'Қаржы қоры').count(), 0); await node(p, 'Бірінші тармақ').waitFor();
await p.waitForTimeout(400); await p.reload(); await to(p, 'board'); assert.doesNotMatch(await col(p, 'y1').innerText(), /Қаржы қоры/); await p.goto(URL_ + '#/settings'); await p.locator('text=Қаржы қоры').first().waitFor({ timeout: 3000 }).catch(async () => { await p.click('text=/Себет|Жойылған/'); }); await p.locator('div:has(> :text("Қаржы қоры")) button:has-text("Қайтару"), li:has-text("Қаржы қоры") button, div:has-text("Қаржы қоры") > button:has-text("Қалпына")').first().click();
await to(p, 'board'); assert.match(words(await col(p, 'y1').innerText()), /↳ Қаржы қоры Бірінші тармақ/); ok('жою, қайтару, себет');
// іздеу, сүзгі, топтау
await p.fill('[aria-label="Стратегиядан іздеу"]', 'каржы'); assert.deepEqual(await p.locator('[data-col]').evaluateAll((l) => l.map((x) => x.dataset.col)), ['y1?have']); await p.fill('[aria-label="Стратегиядан іздеу"]', '');
await p.click('button:has-text("Сүзгі")'); await p.selectOption('label:has-text("Күйі") select', 'progress'); assert.match(await p.innerText('[data-plan-board]'), /Қаржы қоры/); assert.doesNotMatch(await p.innerText('.tboard'), /Күнде 30 бет/); await p.click('text=Тазалау');
await p.selectOption('[aria-label="Топтау"]', 'status'); await drag(p.locator('[data-card^="sitem:g1@"]'), p.locator('[data-col="done"] [data-cards]')); assert.equal((await saved(p, 'Қаржы қоры'))[0].status, 'done'); await p.selectOption('[aria-label="Топтау"]', 'place'); ok('іздеу, сүзгі, топтау');
// Жылдар, бағыт, Талдау
await to(p, ''); assert.equal(await p.locator('[data-year]').count(), 5); { const s = await p.innerText('main'); assert.ok(s.indexOf('Миссиям') < s.indexOf('Миссиядан шығатын') && s.indexOf('Миссиядан шығатын') < s.indexOf('1-жыл')); } assert.match(await p.innerText('[data-year=y1]'), /Мерзімі: 31\.12\.2027 дейін[\s\S]*Кем я хочу стать\?[\s\S]*Что я хочу иметь\?[\s\S]*Чем я хочу заниматься\?/);
await p.fill('#end-y1', '2027-11-30'); assert.match(await p.innerText('[data-year=y2]'), /31\.12\.2028/); await p.fill('#end-y1', '2029-01-01'); await p.waitForSelector('[data-year=y1] [role=alert]'); assert.equal(await p.inputValue('#end-y1'), '2027-11-30'); assert.match(await p.innerText('[data-year=y1]'), /30\.11\.2027/); await p.fill('#end-y1', '2027-12-31');
assert.match(await p.innerText('[data-year=y1] [data-ask=none]'), /Күнде 30 бет/); await p.locator('[data-year=y1] [data-ask=none] > div > div', { hasText: 'Күнде 30 бет' }).locator('button:text-is("Кем я хочу стать?")').click(); assert.equal((await saved(p, 'Күнде 30 бет'))[0].ask, 'be'); assert.match(await p.innerText('[data-year=y1] [data-ask=be]'), /Күнде 30 бет/);
await p.click('[data-year=y2] > button'); await p.click('[data-year=y2] [data-ask=have] >> text=Мақсат қосу'); await p.locator('[data-year=y2] [data-ask=have] textarea').fill('Екінші жылғы'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); { const [x] = await saved(p, 'Екінші жылғы'); assert.deepEqual([x.places, x.ask], [['y2'], 'have']); } await p.fill('#sitem-q-y1-end', 'Жыл соңындағы нәтиже'); await p.screenshot({ path: SHOTS + '/plan-years.png', fullPage: true });
await to(p, 'review'); await p.fill('[aria-label="Жаңа бағыт"]', 'Саяхат'); await p.keyboard.press('Enter'); await p.waitForSelector('[data-area="Саяхат"]'); assert.equal(await p.locator('[data-twins]').count(), 1); assert.match(await p.innerText('main'), /Мерзімі жылына сәйкес емес \(2\)/); await p.fill('#rev-0', 'Бағыт өзгерген жоқ'); await p.click('text=Талдауды сақтау'); await p.waitForSelector('[data-past]');
const bn = (await recs(p)).length; await p.click('text=Біріктіру (2)'); await p.click('text=Растау: біріктіру'); assert.equal(await p.locator('[data-twins]').count(), 0); await p.waitForTimeout(400); assert.equal((await recs(p)).length, bn - 1); assert.deepEqual((await recs(p)).find((x) => x.id === 'sitem:d1').places, ['y2', 'y3']);
await p.click('[data-past] > summary'); assert.match(await p.innerText('[data-past]'), /Бағыт өзгерген жоқ[\s\S]*Кейін жойылған \(1\)/); await p.screenshot({ path: SHOTS + '/plan-review.png', fullPage: true }); ok('жылдар, талдау, тарих, біріктіру');
// 7. Қайта ашқанда сақталады, бір карточка екі рет жоқ
await p.waitForTimeout(400); const before = await recs(p); await p.reload(); await p.waitForSelector('h1'); assert.deepEqual(await recs(p), before); assert.equal(new Set(before.map((x) => x.id)).size, before.length); await load(p); assert.equal((await recs(p)).length, before.length, 'қайта импорт қайталамайды'); assert.ok((await recs(p)).some((x) => x.title === 'Күнде 30 бет'), 'ескі файл жаңасын баспайды'); ok('сақталу, қайта импорт');

// ── телефон ──
const f = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined, colorScheme: 'dark' }); await load(f); await f.click('button:text-is("Қараңғы")');
for (const t of ['', 'board', 'map', 'review']) { await to(f, t); await f.waitForTimeout(150); assert.ok(await flat(f), 'телефон ені: ' + t); await f.screenshot({ path: `${SHOTS}/plan-phone-${t || 'home'}.png` }); }
await to(f, 'board'); await f.tap('[aria-label="3-жыл: ашу"]'); await f.tap('[data-card="sitem:g3@y3"]'); await f.tap('[role=dialog] button:has-text("Картада көрсету")'); await node(f, 'Үшінші жылғы мақсат').waitFor(); assert.equal(await f.inputValue('#map-title'), 'Үшінші жылғы мақсат');
const cdp = await f.context().newCDPSession(f), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), view = () => f.locator('[data-map] g').first().getAttribute('transform');
await f.locator('[data-map]').scrollIntoViewIfNeeded(); const s = await f.locator('[data-map]').boundingBox(), cx = s.x + s.width / 2, cy = s.y + s.height / 2; let v = await view();
await touch('touchStart', [[cx - 40, cy + 120], [cx + 40, cy + 120]]); await touch('touchMove', [[cx - 90, cy + 120], [cx + 90, cy + 120]]); await touch('touchEnd', []); assert.notEqual(await view(), v, 'екі саусақпен үлкейту'); v = await view();
await touch('touchStart', [[cx + 120, cy + 150]]); await touch('touchMove', [[cx + 60, cy + 110]]); await f.waitForTimeout(200); await touch('touchMove', [[cx + 59, cy + 110]]); await f.waitForTimeout(100); await touch('touchEnd', []); assert.notEqual(await view(), v, 'бір саусақпен жылжыту');
// ұстап тұрып басқа жылға апару
await f.waitForTimeout(500); await f.tap('text=Бәрін жабу'); await f.waitForTimeout(100); await f.tap('[data-node="p:y3"]'); await f.tap('[aria-label="Бәрін көрсету"]'); await f.waitForTimeout(150);
await f.locator('[data-map]').scrollIntoViewIfNeeded(); const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, A = await mid(node(f, 'Үшінші жылғы мақсат')), B = await mid(f.locator('[data-node="p:y5"]'));
await touch('touchStart', [A]); await f.waitForTimeout(400); await touch('touchMove', [[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]]); await touch('touchMove', [B]); await f.waitForTimeout(60); await touch('touchEnd', []); assert.deepEqual((await saved(f, 'Үшінші жылғы мақсат'))[0].places, ['y5'], 'телефонда ұстап апару');
await f.waitForTimeout(500); await f.locator('[aria-label="Толық экран"]').click(); await f.waitForSelector('[aria-label="Толық экраннан шығу"]'); { const b = await f.locator('[data-plan-map]').boundingBox(); assert.deepEqual([b.x, b.y, b.width, Math.round(b.height)], [0, 0, 390, await f.evaluate(() => innerHeight)]); const hit = await f.evaluate(() => { const e = document.elementFromPoint(195, innerHeight - 20); return !!e.closest('[data-plan-map]'); }); assert.ok(hit, 'төменгі мәзір картаны жаппайды'); } await f.screenshot({ path: SHOTS + '/plan-phone-full.png' }); await f.tap('button:has-text("Тармақ"), button:has-text("Түйін")'); await f.fill('#map-title', 'Телефоннан'); await f.tap('[data-map-panel] >> text=Толық ашу'); await f.waitForSelector('#si-title'); await f.screenshot({ path: SHOTS + '/plan-phone-card.png' }); assert.equal(await f.inputValue('#si-title'), 'Телефоннан'); await f.tap('[role=dialog] button:has-text("Доскада көрсету")'); await f.waitForSelector('[data-card]:has-text("Телефоннан")'); assert.ok(await flat(f)); ok('телефон');
assert.deepEqual(errs, []); await browser.close(); server.close();
