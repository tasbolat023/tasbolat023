// «Жаңа мен»: қасиет қосу, күніне бір басу (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8830, r));
const URL_ = 'http://localhost:8830/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2027-01-01T04:00:00Z') }); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined }), db = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result.transaction('records').objectStore('records').getAll(); s.onsuccess = () => { q.result.close(); r(s.result.filter((x) => !x.deleted)); }; }; }));
const settle = async () => { await p.clock.runFor(400); await new Promise((r) => setTimeout(r, 120)); }, go = async (h) => { await p.goto(URL_ + '#/' + h); await settle(); }, wide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), shot = (n) => p.screenshot({ path: SHOTS + `/pair-${n}.png`, fullPage: true }), text = async (s) => (await p.locator(s).first().innerText()).replace(/\s+/g, ' ');
const day = async () => { await p.clock.fastForward(24 * 3600000); await p.reload(); await settle(); };
await go('settings'); await p.click('button:text-is("Қараңғы")');
// v22.3-те басталған өзгеріс жұпқа айналады
writeFileSync('/tmp/one.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records: [rec('nprog', 'a', { start: '2026-12-30', end: '', fields: { one: 'Көшкен ескі', one_new: 'Көшкен жаңа', one_from: '2026-12-30' }, me: {}, links: {} }), { kind: 'ncheck', id: 'ncheck:2026-12-31', data: { run: 'nprog:a', date: '2026-12-31', was: 'yes', evening: '' }, deleted: false, updatedAt: 1 }] }));
await p.setInputFiles('#import', '/tmp/one.json'); await p.click('button:text-is("Біріктіру")'); await settle(); await p.reload(); await settle(); await go('kaizen/self'); assert.equal(await p.locator('[data-trait="Көшкен ескі"] [data-was="new"]').count(), 1);
// алып тастау қасиеттің өз бетінде, өшірілгені қайта шықпайды
await p.click('button:text-is("Алып тастау")'); await p.click('button:text-is("Растау: алып тастау")'); await settle(); await p.reload(); await settle(); assert.equal(await p.locator('[data-trait]').count(), 0);
await go('dashboard'); assert.equal(await p.locator('[data-dash-self]').count(), 0); await go('reflect'); assert.equal(await p.locator('[data-pairs-day]').count(), 0);
await go('kaizen/self'); await wide(); await shot('empty'); assert.ok(await p.isDisabled('button:text-is("Қасиетті қосу")'));
const fill = async (t, n = '', o = '') => { await p.fill('#trait', t); await p.fill('#trait-new', n); await p.fill('#trait-old', o); await p.click('button:text-is("Қасиетті қосу")'); await settle(); };
await fill('Батылдық', 'Бейтаныс адаммен бірінші сөйлесемін', 'Үндемей қаламын');
const A = '[data-trait="Батылдық"] ';
await p.click(A + '[data-side="new"]'); await settle(); await p.click(A + '[data-side="old"]'); await settle(); assert.equal(await p.getAttribute(A + '[data-side="new"]', 'aria-pressed'), 'false'); await p.click(A + '[data-side="old"]'); await settle(); assert.equal(await p.locator(A + '[data-pair-stat]').count(), 0);
// бір белгі үш жерде
await go('dashboard'); await p.click('[data-dash-self] [data-side="new"]'); await settle(); await wide(); await go('reflect'); assert.equal(await p.getAttribute('[data-pairs-day] [data-side="new"]', 'aria-pressed'), 'true'); await go('kaizen/self'); await p.fill(A + '[data-note]', 'дүкенде өзім сөйлестім'); await settle();
// келесі күндер, өткен күн, жазба
await day(); assert.match(await text(A + '[data-trait-notes]'), /01\.01 дүкенде/); await p.click(A + '[data-side="old"]'); await day(); await day(); await p.click(A + '[data-side="new"]'); await settle(); await p.click(A + '[data-day="2027-01-03"]'); await settle(); assert.match(await text('[data-ask]'), /3 қаңтар/); await p.click(A + '[data-side="new"]'); await settle(); await p.click('text=Бүгінге қайту'); assert.match(await text(A + '[data-pair-stat]'), /3 күн жаңа мен, 1 күн ескі мен/);
// қанша қасиет керек болса да; тек атауы жеткілікті
for (const n of ['Тәртіп', 'Сабыр', 'Шыншылдық', 'Еңбекқорлық']) { await p.click('button:text-is("Қасиет қосу")'); await fill(n); if (n === 'Тәртіп') { await wide(); await shot('home'); } } assert.equal(await p.locator('[data-trait]').count(), 5); assert.match(await text('[data-trait="Сабыр"]'), /көрсеттім/);
// өзгерткенде белгілер қалады
await p.click('[aria-label="Өзгерту: Батылдық"]'); await p.fill('#trait-new', 'Бірінші қол беремін'); await p.click('button:text-is("Сақтау")'); await settle(); assert.match(await text(A), /Бірінші қол беремін/); assert.match(await text(A + '[data-pair-stat]'), /3 күн/);
for (let i = 0; i < 14; i++) { await day(); await p.click(A + '[data-side="new"]'); await settle(); } assert.equal(await p.locator('[data-strong]').count(), 1); await p.click(A + 'button:text-is("Бойыма сіңді")'); await settle(); assert.match(await text('[data-became]'), /Батылдық/); assert.equal(await p.locator(A).count(), 0); await p.click('button:text-is("Қайтару")'); await settle(); assert.equal(await p.locator(A).count(), 1);
await p.setViewportSize({ width: 320, height: 640 }); await wide(); assert.deepEqual(errs, []); console.log('✓ pairs'); await browser.close(); server.close(); process.exit(0);
