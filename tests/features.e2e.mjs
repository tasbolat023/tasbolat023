// Тақталар: әр функция бөлек тексеріледі (телефон экраны)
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
await new Promise((r) => server.listen(8793, r));
const URL_ = 'http://localhost:8793/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
let page = await ctx.newPage();
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET/.test(m.text()) && errors.push(m.text())); };
const ok = (s) => console.log('✓', s);
const m = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
page = await m.newPage(); watch(page);
const dlg = page.locator('[role=dialog]');
const close = async () => { await page.click('[role=dialog] [aria-label="Жабу"]'); await dlg.waitFor({ state: 'detached' }); };
const add = async (button, field, value) => { if (!(await page.locator(`[aria-label="${field}"]`).count())) await page.click(`button:has-text("${button}") >> nth=0`); await page.fill(`[aria-label="${field}"]`, value); await page.press(`[aria-label="${field}"]`, 'Enter'); };
const col = (n) => page.locator(`section[aria-label="${n}"]`);
const names = (n) => col(n).locator('[data-card] div.text-sm').allInnerTexts();
const card = async (t) => { await page.locator('[data-card]', { hasText: t }).first().click(); await dlg.waitFor(); };
const reopen = async () => { await page.waitForTimeout(400); await page.reload(); await page.waitForSelector('main h1'); };
const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

await page.goto(URL_); assert.equal(await page.locator('nav[aria-label="Мәзір"] >> text=/Тақталар|Күнтізбе|Kaizen/').count(), 0); ok('мәзірде тақта, күнтізбе, Kaizen жоқ');
await page.goto(URL_ + '#/settings/trello');
await add('Жаңа тақта', 'Тақта атауы', 'Бірінші тақта'); await page.waitForSelector('.tboard');
const first = page.url();
await page.click('[aria-label="Тақталарға оралу"]'); await add('Жаңа тақта', 'Тақта атауы', 'Екінші тақта'); await page.waitForSelector('.tboard');
await page.click('[aria-label="Тақталарға оралу"]'); await page.waitForSelector('[data-board]'); assert.equal(await page.locator('[data-board]').count(), 2); ok('1. бірнеше тақта');
await page.goto(first);
for (const n of ['Жоспар', 'Дайын']) { await add('Тізім қосу', 'Тізім атауы', n); await col(n).waitFor(); }
assert.equal(await page.locator('section[data-col]').count(), 2); ok('2. тақта ішінде бірнеше тізім');
for (const t of ['Альфа', 'Бета']) { await col('Жоспар').locator('button:has-text("Карточка қосу")').click().catch(() => {}); await col('Жоспар').locator('input').fill(t); await col('Жоспар').locator('input').press('Enter'); }
assert.deepEqual(await names('Жоспар'), ['Альфа', 'Бета']); ok('3. карточка құру');

// 4. саусақпен басып тұрып сүйреу
const cdp = await m.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const b = await page.locator('[data-card]', { hasText: 'Альфа' }).boundingBox();
await touch('touchStart', b.x + 30, b.y + 10); await page.waitForTimeout(450);
const d = await col('Дайын').locator('h2').boundingBox();
for (let i = 1; i <= 8; i++) await touch('touchMove', b.x + 30, b.y + 10 + ((d.y + 20 - b.y - 10) * i) / 8);
await page.waitForTimeout(150); await touch('touchEnd'); await page.waitForTimeout(400);
assert.deepEqual(await names('Дайын'), ['Альфа']); await reopen(); assert.deepEqual(await names('Дайын'), ['Альфа']); ok('4. карточканы тізімдер арасында сүйреу');

await card('Бета'); await page.fill('#t-desc', 'Толық сипаттама\nекінші жол');
for (const n of ['Дайындық', 'Орындау']) { await page.fill('[placeholder="Жаңа чек-лист"]', n); await page.press('[placeholder="Жаңа чек-лист"]', 'Enter'); }
const list = page.locator('[data-checklist="Дайындық"]');
for (const t of ['бір', 'екі', 'үш', 'төрт', 'артық']) { await list.getByPlaceholder('Тапсырма қосу').fill(t); await list.getByPlaceholder('Тапсырма қосу').press('Enter'); }
await list.locator('[aria-label="Тапсырманы жою"]').last().click();
await list.locator('[aria-label="Тапсырма мәтіні"]').nth(1).fill('екінші (өзгерген)');
await list.locator('input[type=checkbox]').first().check();
await close(); await reopen(); await card('Бета');
assert.equal(await page.inputValue('#t-desc'), 'Толық сипаттама\nекінші жол'); ok('5. толық сипаттама');
assert.equal(await page.locator('[data-checklist]').count(), 2); ok('6. бірнеше чек-лист');
assert.deepEqual(await list.locator('[aria-label="Тапсырма мәтіні"]').evaluateAll((a) => a.map((x) => x.value)), ['бір', 'екінші (өзгерген)', 'үш', 'төрт']);
assert.ok(await list.locator('input[type=checkbox]').first().isChecked()); ok('7. тапсырма қосу, өшіру, өзгерту, белгілеу');
assert.match(await page.locator('[data-total]').innerText(), /25%[\s\S]*1\/4/); assert.equal(await list.locator('[data-list-percent]').innerText(), '25%'); ok('8. орындалу пайызы');

await page.fill('[aria-label="Жаңа белгі"]', 'Шұғыл'); await page.press('[aria-label="Жаңа белгі"]', 'Enter');
await dlg.locator('label:has-text("Карточка түсі") select').selectOption('red');
await page.fill('#t-due', '2020-01-01T10:00');
await close(); await reopen();
const face = page.locator('[data-card]', { hasText: 'Бета' });
assert.match(await face.innerText(), /Шұғыл[\s\S]*01\.01\.2020[\s\S]*25%/); ok('9. белгі, түс, мерзім');

await card('Бета'); await page.click('[role=dialog] button:has-text("Архивтеу")'); await dlg.waitFor({ state: 'detached' });
assert.equal(await face.count(), 0);
await page.click('main header button:has-text("Архив")'); await page.click('[role=dialog] [data-archived] button:has-text("Қайтару")'); await close();
assert.equal(await face.count(), 1); assert.equal(await face.locator('text=25%').count(), 1); ok('10. архивтеу және қалпына келтіру');

await card('Бета'); await page.click('[role=dialog] button:has-text("Осында көшіру")'); await close();
assert.equal(await face.count(), 2); ok('11. карточканы көшіру');

await page.fill('[aria-label="Карточка іздеу"]', 'өзгерген'); assert.match(await page.locator('[data-found]').innerText(), /Табылды: 2/);
await page.fill('[aria-label="Карточка іздеу"]', '');
await page.click('button:has-text("Сүзгі")');
const by = (n) => page.locator(`[data-filter] label:has-text("${n}") select`);
await by('Белгі').selectOption({ label: 'Шұғыл' }); assert.match(await page.locator('[data-found]').innerText(), /Табылды: 2/);
await by('Белгі').selectOption(''); await by('Мерзім').selectOption('none'); assert.match(await page.locator('[data-found]').innerText(), /Табылды: 1[\s\S]*Альфа/);
await by('Мерзім').selectOption('over'); await by('Чек-лист').selectOption('open'); assert.match(await page.locator('[data-found]').innerText(), /Табылды: 2/);
await page.click('[data-filter] >> text=Тазалау'); assert.equal(await page.locator('[data-found]').count(), 0); ok('12. іздеу және сүзгі');

await card('Альфа'); await page.fill('#t-title', 'Альфа жаңа'); await page.fill('[aria-label="Пікір жазу"]', 'ескерту'); await page.press('[aria-label="Пікір жазу"]', 'Enter');
await page.reload(); await dlg.waitFor();
assert.equal(await page.inputValue('#t-title'), 'Альфа жаңа'); assert.match(await dlg.innerText(), /ескерту/); ok('13. автоматты сақтау (бірден қайта ашқанда)');
assert.ok(await wide(), 'бет көлденең шықпауы керек');
await page.screenshot({ path: `${SHOTS}/feature-card.png` }); await close(); await page.screenshot({ path: `${SHOTS}/feature-board.png` });
assert.deepEqual(errors, []); ok('консоль қатесіз');
await browser.close(); server.close();
