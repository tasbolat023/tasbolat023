// Қорғау: көшірме, шифр, қалпына келтіру, құлып, Face ID, екі құрылғының синхрондалуы (сервер үлгімен алмастырылған)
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
await new Promise((r) => server.listen(8797, r));
const URL_ = 'http://localhost:8797/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
const errors = [];
const ok = (m) => console.log('✓ ' + m);
// --- үлгі сервер: supabase/schema.sql ережесі сияқты (ескі өзгеріс жаңасын баспайды, бұрынғы нұсқа сақталады)
const db = new Map(), hist = []; let seq = 0;
const user = { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', email: 'a@test.kz' };
const jwt = ['{"alg":"HS256"}', JSON.stringify({ sub: user.id, exp: 4102444800, role: 'authenticated' }), 'x'].map((x) => Buffer.from(x).toString('base64url')).join('.');
const mock = async (route) => {
  const req = route.request(), u = new URL(req.url()), json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
  if (req.method() === 'OPTIONS') return json({});
  if (u.pathname.includes('/auth/v1/token')) return json({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user });
  if (u.pathname.includes('/auth/v1/')) return json(user);
  if (u.pathname.endsWith('/records_history')) return json([...hist].reverse().slice(0, 100));
  if (req.method() === 'GET') { const sq = u.searchParams.get('seq') || 'gt.0', one = sq.startsWith('in.') && sq.match(/\d+/g).map(Number), gt = Number(sq.slice(3)); return json([...db.values()].filter((r) => (one ? one.includes(r.seq) : r.seq > gt)).sort((a, b) => a.seq - b.seq)); }
  for (const row of [].concat(req.postDataJSON())) {
    const old = db.get(row.id);
    if (old && row.updated_at < old.updated_at) continue;
    if (old && JSON.stringify(old.data) !== JSON.stringify(row.data) || old && old.deleted !== row.deleted) hist.push({ ...old, n: hist.length + 1, saved_at: new Date().toISOString() });
    db.set(row.id, { ...row, seq: ++seq });
  }
  return json([], 201);
};
async function device(opts = {}) {
  const c = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block', acceptDownloads: true, ...opts });
  await c.route('https://mock.supabase.co/**', mock);
  await c.addInitScript(() => localStorage.setItem('tos:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'sb_publishable_test' })));
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(URL_ + '#/settings'); await p.waitForSelector('main h1:has-text("Баптаулар")');
  return p;
}
const login = async (p) => { await p.fill('input[type=email]', user.email); await p.locator('input[autocomplete$="password"]:not([id^="enc"])').last().fill('secret-pass-1'); await p.click('button:text-is("Кіру")'); await p.waitForSelector('text=Синхрондалды'); };
const go = (p, h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const addProblem = async (p, title) => { await go(p, 'kaizen/problems'); await p.fill('[aria-label="Жаңа проблема"]', title); await p.press('[aria-label="Жаңа проблема"]', 'Enter'); };
const sees = async (p, title) => { await go(p, 'kaizen/problems'); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForSelector('text=' + title, { timeout: 15000 }); };

// 1-3: екі құрылғы
const phone = await device(), laptop = await device({ viewport: { width: 1280, height: 800 }, isMobile: false });
await login(phone); await login(laptop);
await addProblem(phone, 'Телефоннан жазылды'); await phone.waitForSelector('[data-sync]:has-text("Синхрондалды")'); await sees(laptop, 'Телефоннан жазылды'); ok('телефон → ноутбук');
await addProblem(laptop, 'Ноутбуктен жазылды'); await laptop.waitForTimeout(3500); await sees(phone, 'Ноутбуктен жазылды'); ok('ноутбук → телефон');
await phone.context().setOffline(true); await addProblem(phone, 'Интернетсіз жазба'); await phone.waitForSelector('[data-sync]:has-text("Интернет жоқ · кезекте")');
await phone.context().setOffline(false); await phone.waitForSelector('[data-sync]:has-text("Синхрондалды")', { timeout: 15000 }); await sees(laptop, 'Интернетсіз жазба'); ok('интернетсіз жазу, кейін синхрондау');

// 7-8: көшірме, тексеру, бүлінуді табу, ескі көшірмеден қайтару
await go(phone, 'settings'); await phone.click('button:has-text("Қазір көшірме жасау")'); await phone.click('button:text-is("Тексеру")');
await phone.waitForSelector('[data-backup] >> text=бүтін');
const copies = await phone.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const s = [...o.result.objectStoreNames].find((n) => /snap/i.test(n)); const r = o.result.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result.map((x) => x.name)); }; }));
for (const n of [/^соңғы көшірме$/, /^\d{4}-\d\d-\d\d$/, /^архив апта/, /^архив ай/]) assert.ok(copies.some((c) => n.test(c)), String(n));
ok('соңғы, күндік, апталық, айлық көшірме жасалды және тексерілді');
const tamper = () => phone.evaluate(() => new Promise((res) => { const o = indexedDB.open('tasbolat-os'); o.onsuccess = () => { const s = [...o.result.objectStoreNames].find((n) => /snap/i.test(n)); const st = o.result.transaction(s, 'readwrite').objectStore(s); const r = st.get('соңғы көшірме'); r.onsuccess = () => { st.put({ ...r.result, json: r.result.json.replace('Телефоннан', 'Бұзылған') }).onsuccess = () => res(); }; }; }));
await tamper(); await phone.click('button:text-is("Тексеру")'); await phone.waitForSelector('text=Бүлінген көшірме: соңғы көшірме'); ok('бүлінген көшірме анықталды');
await phone.click('button:has-text("Қазір көшірме жасау")'); await phone.click('button:text-is("Тексеру")'); await phone.waitForSelector('[data-backup] >> text=бүтін');

// шифрланған файл → жаңа (аккаунтсыз) құрылғыда ашу
await phone.fill('#enc-a', 'mypassword-99'); await phone.fill('#enc-b', 'mypassword-99');
const [dl] = await Promise.all([phone.waitForEvent('download'), phone.click('button:text-is("Жүктеу")')]);
const file = await dl.path(), text = await readFile(file, 'utf8'); assert.ok(!text.includes('Телефоннан') && JSON.parse(text).encrypted === 1); ok('файл шифрланған: мәтін ашық көрінбейді');
const fresh = await device();
await fresh.setInputFiles('#import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
await fresh.fill('#dec', 'wrong-pass-00'); await fresh.click('button:text-is("Ашу")'); await fresh.waitForSelector('text=Құпиясөз қате');
await fresh.fill('#dec', 'mypassword-99'); await fresh.click('button:text-is("Ашу")'); await fresh.click('button:text-is("Біріктіру")'); await sees(fresh, 'Телефоннан жазылды'); ok('басқа құрылғыда шифрланған файлдан қалпына келді');
const fresh2 = await device(); await login(fresh2); await sees(fresh2, 'Интернетсіз жазба'); await sees(fresh2, 'Телефоннан жазылды'); ok('жаңа құрылғыда аккаунтқа кіргенде бәрі келді');

// ескі нұсқаны серверден қайтару
await sees(laptop, 'Телефоннан жазылды'); await laptop.click('text=Телефоннан жазылды'); await laptop.fill('#p-title', 'Қате өзгеріс'); await laptop.click('button:text-is("Дайын")');
await laptop.waitForTimeout(3500); await go(laptop, 'settings'); await laptop.click('button:has-text("Соңғы 100 өзгерісті")');
const row = laptop.locator('[data-version]', { hasText: 'Телефоннан жазылды' }).first(); await row.locator('button').click(); await row.locator('button').click();
await laptop.waitForSelector('text=Ескі нұсқа қайтарылды'); await sees(laptop, 'Телефоннан жазылды'); ok('ескі нұсқа серверден қайтарылды');
// өшірілген жазба себеттен қайтады
await laptop.click('text=Ноутбуктен жазылды'); const del = laptop.locator('button:has-text("Жою")').last(); await del.click(); await laptop.locator('button:has-text("Растау")').click();
await go(laptop, 'settings'); await laptop.locator('[data-trash]', { hasText: 'Ноутбуктен' }).locator('button').click(); await sees(laptop, 'Ноутбуктен жазылды'); ok('өшірілген жазба қалпына келді');
for (const t of ['Телефоннан жазылды', 'Ноутбуктен жазылды', 'Интернетсіз жазба']) assert.ok([...db.values()].some((r) => r.data?.title === t && !r.deleted), t); ok('бірде-бір жазба жоғалмады');

// 4-6: PIN, бұғаттау, 60 секунд, Face ID
const lock = await device(); await lock.close();
const p = await lock.context().newPage(); p.on('pageerror', (e) => errors.push(e.message));
await p.clock.install();
const cdp = await lock.context().newCDPSession(p); await cdp.send('WebAuthn.enable');
await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasUserVerification: true, isUserVerified: true, hasResidentKey: true, automaticPresenceSimulation: true } });
await p.goto(URL_ + '#/settings'); await login(p);
await p.fill('#pin-new', '2580'); await p.fill('#pin-again', '2580'); await p.click('button:text-is("PIN қою")'); await p.click('button:text-is("Face ID қосу")'); await p.waitForSelector('text=Face ID қосылды');
const stored = await p.evaluate(() => JSON.stringify(localStorage)); assert.ok(!stored.includes('2580') || !/"tos:pin[^}]*2580"/.test(stored)); assert.ok(!(await p.evaluate(() => localStorage.getItem('tos:pin'))).includes('"2580"')); ok('PIN ашық сақталмайды');
await p.clock.runFor(70000); assert.equal(await p.locator('[data-lock]').count(), 0); ok('ашық тұрғанда өзі құлыпталмайды');
await p.evaluate(() => window.dispatchEvent(new Event('tos:lock'))); await p.waitForSelector('[data-lock]');
await p.click('button:has-text("Face ID арқылы ашу")'); await p.waitForSelector('[data-lock]', { state: 'detached' }); ok('Face ID ашты (виртуалды аутентификатор)');
await p.evaluate(() => window.dispatchEvent(new Event('tos:lock'))); await p.waitForSelector('[data-lock]');
const wrong = async (n) => { for (let i = 0; i < n; i++) { await p.fill('#lock-input', '1111'); await p.click('button:text-is("Ашу")'); await p.waitForFunction(() => document.querySelector('#lock-input').value === ''); } };
await wrong(5); await p.waitForSelector('text=Тым көп қате'); assert.ok(await p.locator('button:text-is("Ашу")').isDisabled());
await p.reload(); await p.waitForSelector('text=Тым көп қате'); ok('5 қатеден кейін бұғатталды, бетті жаңарту айналып өтпейді');
await p.clock.runFor(31000); await wrong(5); await p.waitForSelector('text=2 минут'); ok('келесі бұғаттау ұзарды');
await p.clock.runFor(121000); await p.fill('#lock-input', '2580'); await p.click('button:text-is("Ашу")'); await p.waitForSelector('[data-lock]', { state: 'detached' }); ok('дұрыс PIN ашты');
assert.deepEqual(errors, []);
await go(phone, 'settings'); await phone.locator('[data-backup]').scrollIntoViewIfNeeded(); await phone.setViewportSize({ width: 390, height: 1150 }); await phone.locator('[data-backup]').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 90)); await phone.screenshot({ path: SHOTS + '/Backup.png' });
await p.evaluate(() => window.dispatchEvent(new Event('tos:lock'))); await p.waitForSelector('[data-lock]'); await p.screenshot({ path: SHOTS + '/Lock.png' });
assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await browser.close(); server.close();
