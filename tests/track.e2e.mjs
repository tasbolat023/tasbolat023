// Күнделікті әдеттер (жасанды деректер)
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
await new Promise((r) => server.listen(8809, r));
const URL_ = 'http://localhost:8809/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
import { writeFileSync } from 'node:fs';
writeFileSync('/tmp/wol-test.csv', '"Дата","Жүгіру","Заметки (Жүгіру)","Өте ұзын атаулы сынақ әдеті таңертеңгі","Заметки (x)"\n27.12.2026,Зеленый,,-,\n28.12.2026,Зеленый,,Синий,\n29.12.2026,Зеленый,,Красный,\n30.12.2026,-,,Зеленый,\n');
const p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.clock.setFixedTime(new Date('2026-12-30T08:00:00Z'));
const fits = async (w) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), w + ' енінен асты');
await p.goto(URL_); await p.click('.tabbar button:text-is("Әдеттер")'); await p.waitForSelector('text=Way of Life-тан енгізу');
const load = async () => { await p.setInputFiles('[aria-label="Way of Life файлы"]', '/tmp/wol-test.csv'); await p.waitForSelector('[data-preview]'); return p.locator('[data-preview]').innerText(); };
assert.match(await load(), /жаңасы 6/); await p.click('button:text-is("Енгізу")'); await p.waitForSelector('[data-habit="Жүгіру"]');
// «Қалғаны»: бүгін белгіленгені көрінбейді; басқанда сәл күтіп жоғалады; «Бүгін» бәрін көрсетеді
{ const names = () => p.locator('[data-habit]').evaluateAll((l) => l.map((x) => x.dataset.habit)), c = (h) => p.locator(`[data-habit="${h}"] [data-mark="2026-12-30"]`), all = 'Өте ұзын атаулы сынақ әдеті таңертеңгі';
  assert.deepEqual(await names(), ['Жүгіру']); assert.match(await p.innerText('[data-view=left]'), /· 1$/); await c('Жүгіру').click(); await p.waitForTimeout(700); assert.equal(await c('Жүгіру').getAttribute('data-status'), 'done'); await p.screenshot({ path: SHOTS + '/track-hold.png' });
  await c('Жүгіру').click(); await p.waitForTimeout(1000); assert.equal(await c('Жүгіру').getAttribute('data-status'), 'skip', 'қайта басса, уақыт қайта саналады'); await p.waitForTimeout(900); assert.deepEqual(await names(), []); await p.waitForSelector('text=Бүгінгі әдеттердің бәрі белгіленді'); await p.screenshot({ path: SHOTS + '/track-empty.png' });
  await p.click('[aria-label="Алдыңғы апта"]').catch(() => p.locator('button:has(svg)').first().click()); await p.waitForTimeout(100); assert.equal((await names()).length, 2, 'өткен аптада бәрі көрінеді');
  await p.click('[data-view=today]'); assert.deepEqual((await names()).sort(), ['Жүгіру', all].sort()); await c('Жүгіру').click(); await c('Жүгіру').click(); await p.waitForTimeout(1700); assert.equal((await names()).length, 2, '«Бүгін» көрінісінде жоғалмайды'); assert.equal(await c('Жүгіру').getAttribute('data-status'), ''); await p.click('[data-view=left]'); assert.deepEqual(await names(), ['Жүгіру']); await p.click('[data-view=today]'); }
const cell = (h, d) => p.locator(`[data-habit="${h}"] [data-mark="${d}"]`);
assert.equal(await cell('Жүгіру', '2026-12-28').getAttribute('data-status'), 'done');
assert.match(await p.locator('[data-today]').innerText(), /1 \/ 2/);
// бір басу: бос -> орындалды -> өткізілді -> орындалмады -> бос
for (const s of ['done', 'skip', 'fail', '', 'done']) { await cell('Жүгіру', '2026-12-30').click(); await p.waitForSelector(`[data-habit="Жүгіру"] [data-mark="2026-12-30"][data-status="${s}"]`); }
assert.match(await p.locator('[data-today]').innerText(), /2 \/ 2/);
assert.equal(await cell('Жүгіру', '2026-12-31').isDisabled(), true);
// қайта енгізу қайталамайды және өзгерткенді баспайды
assert.match(await load(), /жаңасы 0/); assert.equal(await p.locator('button:text-is("Енгізу")').isDisabled(), true); await p.click('button:text-is("Бас тарту")');
await fits('тізім'); await p.screenshot({ path: SHOTS + '/track-list.png', fullPage: false });
await p.click('[data-habit="Жүгіру"] >> text=Жүгіру'); await p.waitForSelector('[data-rates]');
assert.match(await p.locator('[data-rates]').innerText(), /100%/); assert.match(await p.locator('main').innerText(), /Қатарынан\s+4|4\s+Қатарынан/i);
await p.fill('[aria-label="Комментарий мәтіні"]', 'сынақ жазба'); await p.click('button:text-is("Сақтау") >> nth=0'); await p.waitForSelector('[data-daynote] >> text=сынақ жазба');
await fits('толық'); await p.screenshot({ path: SHOTS + '/track-detail.png', fullPage: true });
await p.reload(); await p.click('[data-view=today]'); await p.waitForSelector('[data-habit="Жүгіру"]'); assert.equal(await cell('Жүгіру', '2026-12-30').getAttribute('data-status'), 'done');
await p.click('[data-habit="Жүгіру"] >> text=Жүгіру'); assert.equal(await p.inputValue('[aria-label="Комментарий мәтіні"]'), 'сынақ жазба'); await p.click('button:text-is("Барлық әдеттер")');
// келесі күні жаңа белгі ашылады, ескісі сақталады
await p.clock.setFixedTime(new Date('2026-12-31T08:00:00Z')); await p.reload(); await p.waitForSelector('[data-habit="Жүгіру"]');
assert.equal(await cell('Жүгіру', '2026-12-31').isDisabled(), false); assert.match(await p.locator('[data-today]').innerText(), /0 \/ 2/);
await p.fill('[aria-label="Жаңа әдет атауы"]', 'Кола ішпеу'); await p.check('text=Теріс әдет'); await p.click('button:text-is("Қосу")'); await p.waitForSelector('[data-habit="Кола ішпеу"] >> text=теріс');
await p.click('button:text-is("Анализ")'); await p.waitForSelector('[data-chart]');
assert.match(await p.locator('[data-sum]').innerText(), /%/);
for (const t of ['Ай', 'Тоқсан', 'Жыл', 'Жалпы']) { await p.click(`button:text-is("${t}")`); await p.waitForSelector('[data-chart] .recharts-bar-rectangle path'); await fits(t); }
assert.match(await p.locator('[data-rate="Жүгіру"]').innerText(), /100%\s*4 \/ 4/);
await p.screenshot({ path: SHOTS + '/track-analysis.png', fullPage: true });
await p.click('.tabbar button:text-is("Басты")'); assert.match(await p.innerText('[data-trackercard]'), /\d \/ 3/); assert.equal(await p.locator('[data-todayhabit]').count(), 0);
await fits('басты'); await p.screenshot({ path: SHOTS + '/track-home.png' }); await p.click('[data-trackercard]'); await p.waitForSelector('[data-view=left]'); await p.click('.tabbar button:text-is("Басты")');
await p.setViewportSize({ width: 360, height: 700 }); await fits('360'); await p.screenshot({ path: SHOTS + '/track-360.png' });
assert.deepEqual(errs, []); console.log('✓ track'); await browser.close(); server.close();
