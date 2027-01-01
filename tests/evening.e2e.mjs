// «Кешкі 3 минут»: бір бет, жауап өз бөліміне түседі; түн ортасынан кейін кешегі күн (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8821, r));
const URL_ = 'http://localhost:8821/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2027-01-10T10:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const records = [rec('track', 'run', { title: 'Жүгіру', negative: false, order: 0, archived: false }), rec('track', 'read', { title: 'Оқу', negative: false, order: 1, archived: false }), rec('mark', 'track:read:2027-01-10', { habit: 'track:read', date: '2027-01-10', status: 'done' }), rec('nprog', 'a', { start: '2027-01-05', end: '', fields: {}, me: {}, links: {} }), rec('reflect', '2027-01-10', { date: '2027-01-10', fields: { q2: 'бұрынғы жауап', fix: 'бұрынғы фиксация' }, done: false })];
writeFileSync('/tmp/evening.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
const db = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('tasbolat-os'); q.onsuccess = () => { const s = q.result.transaction('records').objectStore('records').getAll(); s.onsuccess = () => { q.result.close(); r(Object.fromEntries(s.result.filter((x) => !x.deleted).map((x) => [x.id, x.data]))); }; }; }));
const go = async (h) => { await p.goto(URL_ + '#/' + h); await p.waitForTimeout(350); }, at = async (t) => { await p.clock.setFixedTime(new Date(t)); await p.goto(URL_ + '#/dashboard'); await p.reload(); await p.waitForSelector('[data-more]'); };
const wide = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n);
await go('settings'); await p.click('button:text-is("Қараңғы")'); await p.setInputFiles('#import', '/tmp/evening.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(600);
// күндіз басты бетте жоқ, рефлексияда бар; мақсаттар бір жолға жиналған
await at('2027-01-10T10:00:00Z'); assert.equal(await p.locator('[data-evening-open]').count(), 0); assert.equal(await p.locator('[data-fold]').count(), 0); await p.screenshot({ path: SHOTS + '/evening-home.png', fullPage: true }); await p.click('[data-more] > button'); assert.equal(await p.locator('[data-fold]').count(), 5); await wide('басты'); await go('reflect'); assert.equal(await p.locator('[data-evening-open]').count(), 1);
// 20:00
await at('2027-01-10T15:00:00Z'); await p.screenshot({ path: SHOTS + '/evening-dash.png' }); await p.click('[data-evening-open]'); await p.waitForSelector('[data-evening-page="2027-01-10"]'); assert.deepEqual(await p.locator('[data-todayhabit]').evaluateAll((l) => l.map((x) => x.dataset.todayhabit)), ['Жүгіру']); assert.equal(await p.locator('[data-evening-page] textarea[id^="q"]').count(), 3);
await p.click('[data-todayhabit="Жүгіру"] [data-mark]'); await p.waitForSelector('text=Бәрі белгіленді'); assert.equal(await p.locator('[data-todayhabit]').count(), 1); await p.click('[data-evening] button:text-is("Иә")'); await p.fill('#q1', 'шаршатқан'); await p.fill('#q5', 'түзету'); await p.fill('#q8', 'қадам'); await wide('кеш'); await p.screenshot({ path: SHOTS + '/evening.png', fullPage: true });
await p.click('text=Толық жазу'); assert.equal(await p.locator('[data-evening-page] textarea[id^="q"]').count(), 8); assert.equal(await p.inputValue('#q2'), 'бұрынғы жауап'); assert.equal(await p.inputValue('#fix'), 'бұрынғы фиксация'); await p.fill('#q6', 'сабақ'); await p.click('button:text-is("Күнді аяқтау")'); await p.waitForSelector('[data-more]'); assert.equal(await p.locator('[data-evening-open]').count(), 0, 'аяқталған соң жасырылады'); await p.waitForTimeout(400);
{ const d = await db(), r = d['reflect:2027-01-10']; assert.deepEqual(r.fields, { q2: 'бұрынғы жауап', fix: 'бұрынғы фиксация', q1: 'шаршатқан', q5: 'түзету', q8: 'қадам', q6: 'сабақ' }); assert.equal(r.done, true); assert.equal(d['mark:track:run:2027-01-10'].status, 'done'); assert.equal(d['ncheck:2027-01-10'].was, 'yes'); }
await go('reflect'); assert.equal(await p.inputValue('#q8'), 'қадам'); assert.equal(await p.locator('[data-evening-open]').count(), 0);
// 12-сі 00:30: 11-іне жазылады, 12-сі таза; бос аяқтаса рефлексия жасалмайды
await at('2027-01-11T19:30:00Z'); assert.match(await p.innerText('[data-evening-open]'), /Кешегі күнге: 11 қаңтар/); await p.click('[data-evening-open]'); await p.waitForSelector('[data-evening-page="2027-01-11"]'); await p.click('[data-todayhabit="Оқу"] [data-mark]'); await p.click('button:text-is("Күнді аяқтау")'); await p.waitForTimeout(400); { const d = await db(); assert.equal(d['mark:track:read:2027-01-11'].status, 'done'); assert.ok(!d['mark:track:read:2027-01-12'] && !d['reflect:2027-01-11'] && !d['reflect:2027-01-12']); }
assert.deepEqual(errs, []); console.log('✓ evening'); await browser.close(); server.close(); process.exit(0);
