// Trello модулінің қабылдау тесті (ТЗ 9-бөлім)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { board } from './trello.fixture.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = req.url.split('?')[0].slice(1) || 'index.html';
  try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); }
});
await new Promise((r) => server.listen(8792, r));
const URL_ = 'http://localhost:8792/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
let page = await ctx.newPage();
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET/.test(m.text()) && errors.push(m.text())); };
watch(page);
const ok = (s) => console.log('✓', s);
const titles = (name) => page.locator(`section[aria-label="${name}"] [data-card] .text-sm`).allInnerTexts();
const lists = () => page.locator('section[data-col] h2').evaluateAll((a) => a.map((x) => x.firstChild.textContent.trim()));
const upload = async () => {
  await page.setInputFiles('#trello-files', { name: 'board.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(board)) });
  await page.waitForSelector('[data-preview]');
  await page.click('[data-preview] >> text=Импорттау');
  await page.waitForSelector('text=Жаңа:');
};
const drag = async (from, to) => {
  const a = await from.boundingBox(), b = await to.boundingBox();
  await page.mouse.move(a.x + 20, a.y + 10); await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + 20, { steps: 3 }); await page.mouse.move(b.x + b.width / 2, b.y + b.height - 3, { steps: 8 });
  await page.mouse.up(); await page.waitForTimeout(200);
};

await page.goto(URL_); await page.waitForSelector('h1');
await page.evaluate(() => (location.hash = '/settings'));
await page.click('text=TRELLO | Менің жұмыс кеңістігім');
await upload();
assert.match(await page.innerText('main'), /тізім 4\/4, карточка 4\/4/);
await upload();
assert.match(await page.innerText('main'), /Жаңа: 0, жаңарған: 0, өзгеріссіз: 9/);
assert.equal(await page.locator('[data-board]').count(), 1); ok('1. тақта импортталды, қайта импорт дубликатсыз');
await page.click('[data-board="Сынақ тақтасы"]');
await page.waitForSelector('section[data-col]');
assert.deepEqual(await lists(), ['Жоспар', 'Орындалуда', 'Бос тізім']); ok('2. тізімдер мен реті (бос тізім де бар)');
assert.deepEqual(await titles('Жоспар'), ['Нөлінші карточка', 'Бірінші карточка']);
assert.deepEqual(await titles('Орындалуда'), []); ok('3. карточка саны мен реті');
await page.click('text=Бірінші карточка');
const dlg = page.getByRole('dialog'); await dlg.waitFor();
assert.equal(await dlg.locator('[data-checklist="Дайындық"] [data-item]').count(), 3);
assert.deepEqual(await dlg.locator('[data-checklist="Дайындық"] input[type=checkbox]').evaluateAll((a) => a.map((x) => x.checked)), [true, false, false]);
assert.match(await dlg.locator('[data-percent]').innerText(), /33% \(1\/3\)/);
assert.equal(await dlg.locator('#t-desc').inputValue(), 'Толық сипаттама\nекінші жол'); ok('4–5. чек-листтер мен статустар сәйкес');
await page.screenshot({ path: `${SHOTS}/trello-card.png` });
await dlg.locator('[data-checklist="Дайындық"] input[placeholder="Тапсырма қосу"]').fill('төрт');
await page.keyboard.press('Enter');
await dlg.locator('[data-checklist="Дайындық"] input[type=checkbox]').nth(1).check(); ok('8. чек-листке тапсырма қосылды');
await page.keyboard.press('Escape'); await page.waitForSelector('[role=dialog]', { state: 'detached' });

await drag(page.locator('[data-card]', { hasText: 'Бірінші' }), page.locator('section[aria-label="Орындалуда"]'));
assert.deepEqual(await titles('Орындалуда'), ['Бірінші карточка']);
assert.equal(await page.locator('[role=dialog]').count(), 0); ok('6. карточка сүйреп жылжытылды');
const col = page.locator('section[aria-label="Жоспар"]');
await col.getByText('Карточка қосу').click(); await col.locator('input').fill('Жаңа карточка'); await page.keyboard.press('Enter'); ok('7. жаңа карточка');
await drag(col.locator('[data-card]', { hasText: 'Нөлінші' }), col.locator('[data-card]', { hasText: 'Жаңа' }));
assert.deepEqual(await titles('Жоспар'), ['Жаңа карточка', 'Нөлінші карточка']);
await drag(page.locator('section[aria-label="Бос тізім"] h2'), page.locator('section[aria-label="Жоспар"] h2'));
const order = await lists(); assert.equal(order[0], 'Бос тізім', String(order)); ok('тізім ішінде және тізімдердің орнын ауыстыру');

// 9–10. жабу, интернетсіз қайта ашу
await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
const url = page.url(); await page.close(); await ctx.setOffline(true);
page = await ctx.newPage(); watch(page); await page.goto(url); await page.waitForSelector('section[data-col]');
assert.deepEqual(await lists(), order);
assert.deepEqual(await titles('Жоспар'), ['Жаңа карточка', 'Нөлінші карточка']);
await page.click('text=Бірінші карточка');
assert.match(await page.locator('[data-percent]').innerText(), /75% \(3\/4\)|50% \(2\/4\)/);
assert.match(await page.locator('[data-percent]').innerText(), /2\/4/); ok('9–10. интернетсіз қайта ашқанда бәрі сақталған');
await page.click('[role=dialog] >> text=Архивтеу'); await page.waitForSelector('[role=dialog]', { state: 'detached' });
await page.click('main header >> button:has-text("Архив")');
await page.getByRole('dialog').locator('.row', { hasText: 'Бірінші' }).getByText('Қайтару').click();
await page.keyboard.press('Escape');
assert.deepEqual(await titles('Орындалуда'), ['Бірінші карточка']); ok('архивтеу және қалпына келтіру');
await page.screenshot({ path: `${SHOTS}/trello-board.png` });
await ctx.setOffline(false);
await page.click('main header >> button:has-text("Тақта")');
await page.getByRole('button', { name: 'Стратегия бөліміне' }).click();
await page.waitForSelector('text=Стратегияға көшірілді');
await page.getByRole('button', { name: 'Доска контроляға' }).click();
await page.waitForSelector('text=Жаңа ереже не алгоритм жоқ');
await page.keyboard.press('Escape');
await page.evaluate(() => (location.hash = '/strategy'));
await page.reload();
assert.deepEqual((await page.locator('nav button').filter({ hasText: /^1[345]\./ }).allInnerTexts()).map((t) => t.replace(/^\d+\. /, '')), ['Бос тізім', 'Жоспар', 'Орындалуда']);
await page.click('nav >> text=Жоспар');
assert.equal(await page.locator('textarea[aria-label="Тармақ атауы"]').count(), 2);
await page.screenshot({ path: `${SHOTS}/trello-strategy.png` });
await page.evaluate(() => (location.hash = '/constitution'));
await page.waitForSelector('[data-board]');
assert.doesNotMatch(await page.locator('[data-board]').innerText(), /Жоспар/);
await page.screenshot({ path: `${SHOTS}/trello-control.png` });
ok('Стратегия және Доска контроля бөлімдеріне көшіру');
await ctx.close();

// Телефон: басып тұрып сүйреу, свайп айналдырады
const m = await browser.newContext({ ...devices['Pixel 7'] });
page = await m.newPage(); watch(page);
await page.goto(URL_ + '#/settings/trello'); await upload(); await page.click('[data-board="Сынақ тақтасы"]'); await page.waitForSelector('section[data-col]');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'бет көлденең шықпауы керек');
const cdp = await m.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const card = await page.locator('[data-card]', { hasText: 'Нөлінші' }).boundingBox();
const x = card.x + 30, y = card.y + 15;
await touch('touchStart', x, y); await page.waitForTimeout(450);
const vw = page.viewportSize().width;
for (let i = 1; i <= 8; i++) await touch('touchMove', x + ((vw - 10 - x) * i) / 8, y);
await page.waitForTimeout(150);
const next = await page.locator('section[aria-label="Орындалуда"]').boundingBox();
await touch('touchMove', Math.min(vw - 10, next.x + 60), y + 40); await page.waitForTimeout(100);
await touch('touchEnd'); await page.waitForTimeout(300);
assert.ok(!(await titles('Жоспар')).includes('Нөлінші карточка'), 'саусақпен жылжыту'); ok('телефонда басып тұрып сүйреу');
await page.screenshot({ path: `${SHOTS}/trello-phone.png` });

assert.deepEqual(errors, []);
ok('консоль қатесіз');
await browser.close(); server.close();
