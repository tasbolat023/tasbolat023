// Әдеттерді зерттеу: толық цикл, телефон экранында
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
await new Promise((r) => server.listen(8801, r));
const URL_ = 'http://localhost:8801/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const page = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block', colorScheme: 'dark' })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const ok = (s) => console.log('✓', s);
const btn = (t) => page.click(`button:has-text("${t}")`);
const exact = (t) => page.click(`button:text-is("${t}")`);
const step = (n) => page.click(`[role=tab][aria-label="${n}"]`);
const shot = (n) => page.screenshot({ path: `${SHOTS}/habit-${n}.png` });

await page.goto(URL_ + '#/kaizen'); await page.waitForSelector('h1');
const tabs = await page.locator('main button[aria-pressed]').allInnerTexts();
assert.deepEqual(tabs.slice(0, 8), ['Басты', 'Нәтижелер', 'Доска', 'Проблемалар', 'Оптимизация', 'Әдеттер', 'Алгоритмдер', 'Аналитика']);
await exact('Әдеттер'); await btn('Жаңа әдетті зерттеу');
await page.fill('#hs-title', 'Кешкі телефон'); await page.fill('#hs-behavior', 'Ұйықтар алдында телефон қараймын'); await exact('Бастау');
await page.waitForSelector('text=1-кезең: Бақылау'); ok('зерттеу құрылды, навигация реті дұрыс');

for (const d of ['2026-12-28T22:10', '2026-12-29T22:40', '2026-12-30T23:00']) {
  await btn('Жаңа бақылау'); await page.fill('#ho-at', d); await page.fill('#ho-place', 'Жатын бөлме'); await exact('Шаршау'); await page.fill('#ho-did', 'телефон'); await exact('Сақтау');
}
assert.equal(await page.locator('[data-obs]').count(), 3);
await page.locator('[data-obs] button:text-is("Өзгерту")').first().click(); await page.fill('#ho-did', 'видео көрдім'); await exact('Сақтау');
await page.waitForSelector('text=видео көрдім');
await btn('Жаңа бақылау'); await exact('Сақтау'); assert.equal(await page.locator('[data-obs]').count(), 4);
const del = page.locator('[data-obs]').first(); await del.locator('button:has-text("Жою")').click(); await del.locator('button:has-text("Растау")').click();
assert.equal(await page.locator('[data-obs]').count(), 3); ok('бақылау: қосу, өзгерту, өшіру');
await shot('1-observe');

await btn('Келесі кезең'); 
for (const t of ['Кітап оқу', 'Душ']) { await btn('Жаңа эксперимент'); await page.fill('#he-title', t); await page.fill('#he-need', 'демалу'); await page.fill('#he-result', 'жақсы'); await exact('Қалмады'); await exact('Сақтау'); }
await page.waitForSelector('text=2/2 · болжам күшейіп тұр'); ok('эксперименттер мен болжам');
await btn('Келесі кезең');
await page.waitForSelector('text=Болжамды заңдылық'); await page.locator('button:text-is("Растаймын")').first().click(); await page.waitForSelector('text=Расталды');
await page.fill('#hs-signal', 'кеште шаршағанда'); ok('сигнал талдауы'); await shot('3-signal');
await btn('Келесі кезең');
await page.fill('#hp-action', 'телефонды басқа бөлмеге қоямын'); await page.fill('#hp-reward', 'демалу'); await exact('Алгоритмдерге сақтау'); await page.waitForSelector('text=Алгоритмдерге сақталды.');
await exact('Алгоритмді жаңарту'); await page.waitForSelector('text=Алгоритм жаңартылды.');
await btn('Жаңа нұсқа жасау'); await page.waitForSelector('text=Жоспар (2-нұсқа)'); ok('жоспар, алгоритм, нұсқа');
await btn('Келесі кезең');
await exact('Жаңа әрекет жасадым'); await exact('Белгілеу'); await exact('Ескі әдетке оралдым'); await page.fill('#hm-what', 'кеш келдім'); await exact('Белгілеу');
assert.equal(await page.locator('[data-mark]').count(), 2); await page.waitForSelector('text=50%'); ok('нәтижені бақылау'); await shot('5-track');
await step('Аналитика'); await page.waitForSelector('text=Жаңа алгоритмнің тиімділігі'); await shot('6-stats');
await page.reload(); await page.waitForSelector('text=Кешкі телефон');
await step('Бақылау'); assert.equal(await page.locator('[data-obs]').count(), 3); ok('қайта жүктегенде сақталған');
await exact('Алгоритмдер'); await page.waitForSelector('section[aria-label="Алгоритмдер"]'); assert.equal(await page.locator('section[aria-label="Алгоритмдер"] button:has-text("Как өзгерту: Кешкі телефон")').count(), 1); ok('алгоритм дубликатсыз');
await exact('Әдеттер'); await page.waitForSelector('[data-study]'); assert.match(await page.innerText('[data-study]'), /100%/); await shot('0-list');
await exact('Проблемалар'); await page.fill('[aria-label="Жаңа проблема"]', 'Кеш ұйықтау'); await page.press('[aria-label="Жаңа проблема"]', 'Enter');
await page.click('[data-problem="Кеш ұйықтау"]'); await btn('Әдет ретінде зерттеу'); await page.waitForSelector('text=1-кезең'); ok('проблемадан зерттеу');
await page.goto(URL_ + '#/kaizen/stats'); await page.waitForSelector('text=Әдеттерді зерттеу'); ok('жалпы аналитика');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'көлденең айналдыру жоқ');
assert.deepEqual(errors, []); ok('консоль қатесіз');
await browser.close(); server.close();
