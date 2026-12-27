// Рефлексия: телефон экранында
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
await new Promise((r) => server.listen(8794, r));
const URL_ = 'http://localhost:8794/', SHOTS = process.env.SHOTS || '/tmp';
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

await page.goto(URL_); await page.click('nav[aria-label="Мәзір"] >> text=Рефлексия'); await page.waitForSelector('#q8');
assert.equal(await page.locator('textarea[id^=q]').count(), 8); assert.match(await page.locator('[data-panel]').innerText(), /Жоқ/); ok('8 сұрақ, бүгін жазылмаған');
await page.fill('#q1', 'Жұмыстағы адамдармен қарым-қатынас энергиямды алды');
await page.fill('#q2', 'Кітап оқыдым'); await page.reload();
assert.equal(await page.inputValue('#q1'), 'Жұмыстағы адамдармен қарым-қатынас энергиямды алды'); ok('автоматты сақталады, қайта ашқанда тұр');
assert.match(await page.locator('[data-panel]').innerText(), /Жазылды[\s\S]*1\/7/);
await page.click('[aria-label="Жеке даму: растау"]').catch(() => {});
await page.fill('[aria-label="Тақырып қосу"]', 'Өз тақырыбым'); await page.press('[aria-label="Тақырып қосу"]', 'Enter'); await page.waitForSelector('[data-topic="Өз тақырыбым"]');
await page.click('[aria-label="Өз тақырыбым: алып тастау"]'); assert.equal(await page.locator('[data-topic="Өз тақырыбым"]').count(), 0); ok('тақырыпты қолмен қосу, алу');
await page.click('text=Рефлексияны аяқтау'); assert.equal(await page.locator('[data-status]').innerText(), 'Аяқталды'); ok('аяқтау');
await page.screenshot({ path: SHOTS + '/r-today.png' });
const past = new Date(Date.now() + 5 * 3600000 - 86400000).toISOString().slice(0, 10);
await page.goto(URL_ + '#/reflect/d/' + past); await page.fill('#q1', 'Адамдармен сөйлескеннен кейін шаршадым'); await page.fill('#q8', 'ештеңе');
const go = async (p) => { await page.goto(URL_ + '#/reflect/' + p); };
await go('archive'); assert.equal(await page.locator('[data-entry]').count(), 2);
await page.fill('[aria-label="Жазбалардан іздеу"]', 'кітап'); assert.equal(await page.locator('[data-entry]').count(), 1); ok('архив және іздеу');
await go('topics'); await page.click('[data-theme-row="Қарым-қатынас"] button'); assert.match(await page.locator('[data-theme-row="Қарым-қатынас"]').innerText(), /30 күнде[\s\S]*2/);
await page.screenshot({ path: SHOTS + '/r-topics.png' }); ok('тақырып бойынша топтау');
for (const span of ['week', 'month', 'quarter']) {
  await go(span); await page.waitForSelector('[aria-label="Алдыңғы кезең"]');
  if (!(await page.locator('[aria-label="Қорытынды мәтіні"]').count())) await page.click('[aria-label="Алдыңғы кезең"]');
  const box = page.locator('[aria-label="Қорытынды мәтіні"]'); assert.match(await box.inputValue(), /күн жазылды/);
  await box.fill('Өзім жазған ' + span); await page.reload();
  if (!(await box.count())) await page.click('[aria-label="Алдыңғы кезең"]');
  assert.equal(await box.inputValue(), 'Өзім жазған ' + span);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), span);
  if (span === 'week') await page.screenshot({ path: SHOTS + '/r-week.png' });
}
ok('апта, ай, тоқсан: қорытынды сақталады');
await go('stats'); await page.waitForSelector('text=Айлық толтыру'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await page.screenshot({ path: SHOTS + '/r-stats.png' }); ok('аналитика');
assert.deepEqual(errors, []); ok('консоль қатесіз');
await browser.close(); server.close();
