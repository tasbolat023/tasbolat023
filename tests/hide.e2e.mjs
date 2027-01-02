// «Кола Зеро» → «Сладкая вода» және «Жасыру» батырмасы (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8841, r));
const URL_ = 'http://localhost:8841/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const q = (id, title, icon = '🚫') => rec('quit', id, { title, icon, color: '#2563eb', start: '2026-12-01T00:00:00.000Z' });
const tr = (id, title, order) => rec('track', id, { title, negative: true, order, archived: false });
writeFileSync('/tmp/hide.json', JSON.stringify({ app: 'TASBOLAT SuperApp', format: 1, records: [q('c', 'Кола Зеро'), q('k', 'Кофе', '☕'), q('p', 'Порно'), q('m', 'Мастурбация'), q('x', 'Басқа нәрсе'), tr('a', 'Жүгіру', 0), tr('b', 'Порно көрмеу', 1), rec('mark', 'track:b:2026-12-31', { habit: 'track:b', date: '2026-12-31', status: 'done' }), ...['28', '29', '30'].map((d) => rec('mark', 'track:b:2026-12-' + d, { habit: 'track:b', date: '2026-12-' + d, status: 'fail' })), rec('track', 'e', { title: 'Порно туралы оқу', unit: 'мин', order: 2, archived: false }), rec('mark', 'track:e:2026-12-31', { habit: 'track:e', date: '2026-12-31', status: 'done', amount: 10 }), rec('qslip', 'old', { quitId: 'quit:c', at: '2026-12-30T17:25:00.000Z', litres: 0.5, money: 700, place: '', note: '' }),
  rec('hstudy', 's', { date: '2026-12-30', title: 'Өз атым', fields: { source: 'quit:quit:p' } }), rec('hstudy', 'c', { date: '2026-12-30', title: 'Кола Зеро', fields: { source: 'quit:quit:c' } }), { ...rec('quit', 'd', q('d', 'Порно 2').data), deleted: true }] }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined }); await p.goto(URL_ + '#/settings'); await p.setInputFiles('#import', '/tmp/hide.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(400);
const BAD = /порн|мастурб|Басқа нәрсе|Өз атым/i, at = async (h) => { await p.goto(URL_ + '#/' + h); await p.waitForTimeout(150); return p.innerText('body'); };
// атауы ауысады, бұрынғы жазба қай сусын екенін ұмытпайды
let t = await at('habits/quit'); assert.match(t, /Сладкая вода/); assert.doesNotMatch(t, /Кола Зеро/); assert.match(t, /Порно/); assert.match(t, /Порно 2/);
assert.match(await at('habits/quit/quit%3Ac'), /Cola Zero · 0,5 л/); assert.match(await at('habits/research'), /Сладкая вода/);
// қолмен өзгертілген атау қайта ауыспайды
await at('habits/quit/quit%3Ac'); await p.click('button:text-is("Өңдеу")'); await p.fill('#q-title', 'Кола зеро 2'); await p.click('button:text-is("Сақтау")'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(300); assert.match(await at('habits/quit'), /Кола зеро 2/);
// кофеде газдалған сусындар тізімі шықпайды
await at('habits/quit/quit%3Ak'); await p.click('text=/Кофе іштің бе/'); assert.equal(await p.locator('[data-drinks] button').count(), 0);
// кез келген әдетті қолмен жасыруға болады
await at('habits/quit/quit%3Ax'); await p.click('button:text-is("Өңдеу")'); assert.equal(await p.isChecked('#q-secret'), false); await p.check('#q-secret'); await p.click('button:text-is("Сақтау")');
await at('habits/quit'); await p.screenshot({ path: SHOTS + '/hide-off.png' });
// ашық тұрған бетте басылса, бірден тізімге қайтады
await at('habits/quit/quit%3Ap'); await p.click('[data-hide]'); t = await p.innerText('body'); assert.doesNotMatch(t, BAD); assert.match(t, /Кофе/); assert.match(t, /ҚОСЫЛҒАН ӘДЕТТЕР|Қосылған әдеттер\s*2/i);
await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: SHOTS + '/hide-on.png' });
for (const h of ['habits/quit', 'habits', 'habits/analysis', 'habits/research', 'habits/research/hstudy%3As', 'analytics', 'effect', 'effect/day', 'effect/stats', 'effect/acts', 'effect/loss', 'effect/advice', 'effect/day/2026-12-31', 'dashboard', 'settings', 'reflect']) { await at(h); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); assert.doesNotMatch(await p.innerText('body'), BAD, h); }
await p.reload(); await p.waitForTimeout(300); assert.doesNotMatch(await at('habits/quit'), BAD);
await p.click('[data-hide]'); assert.match(await p.innerText('body'), /Мастурбация/); assert.match(await at('habits'), /Порно көрмеу|Жүгіру/);
assert.deepEqual(errs, []); await browser.close(); server.close(); console.log('✓ hide');
