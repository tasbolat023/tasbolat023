// Қаржы: импорт, жазба, қалдық (жасанды деректер)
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
await new Promise((r) => server.listen(8804, r));
const URL_ = 'http://localhost:8804/', SHOTS = process.env.SHOTS || '/tmp';
const browser = await chromium.launch();
import { writeFileSync } from 'node:fs';
const head = 'date;categoryName;payee;comment;outcomeAccountName;outcome;outcomeCurrencyShortTitle;incomeAccountName;income;incomeCurrencyShortTitle;createdDate;changedDate;qrCode';
const line = (date, cat, note, oa, o, ia, i, cur = 'KZT') => `${date};"${cat}";;"${note}";${oa};${o};${cur};${ia};${i};${cur};${date} 10:00:00;${date} 10:00:00;`;
writeFileSync('/tmp/zen-test.csv', '\ufeff' + [head,
  line('2026-12-01', 'Жалақы', '', 'Bank', '', 'Bank', '1000,50'),
  line('2026-12-02', 'Тамақ', 'a;b "c"'.replace(/"/g, '""'), 'Bank', '200', 'Bank', ''),
  line('2026-12-02', 'Тамақ', 'a;b ""c""', 'Bank', '200', 'Bank', ''),
  line('2026-12-03', '', '', 'Bank', '300', 'Долги', '300'),
  line('bad', 'x', '', 'Bank', '1', 'Bank', ''),
  line('2026-12-04', 'x', '', 'Bank', '5', 'Bank', '', 'USD'),
].join('\n'));
const p = await (await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.clock.setFixedTime(new Date('2026-12-30T08:00:00Z'));
await p.goto(URL_ + '#/money'); await p.waitForSelector('text=Дзен-маниден енгізу');
const pick = () => p.setInputFiles('[aria-label="Дзен-мани файлы"]', '/tmp/zen-test.csv');
await pick(); let t = await p.locator('[data-preview]').innerText();
assert.match(t, /Файлда: 6/); assert.match(t, /Жаңа: 4/); assert.match(t, /Қате: 2/);
await p.click('button:text-is("Енгізу")'); await p.waitForSelector('text=Санаттар бойынша');
// аударым кіріс те, шығыс та емес
t = await p.locator('main').innerText(); assert.match(t, /1 001 ₸/); assert.match(t, /400 ₸/); assert.doesNotMatch(t, /700 ₸/);
// қайта енгізу қосарламайды
await p.click('main button:text-is("Тағы")'); await pick(); t = await p.locator('[data-preview]').innerText(); assert.match(t, /Жаңа: 0/); assert.match(t, /Бұрын енгізілген: 4/);
// қалдық: енгізілгеннен кейінгі операция ғана есептеледі
await p.fill('[aria-label="Bank: қазіргі қалдық"]', '5000'); await p.locator('[data-account="Bank"] button:text-is("Сақтау")').click();
assert.match(await p.locator('[data-account="Bank"]').innerText(), /5 000 ₸/);
await p.clock.setFixedTime(new Date('2026-12-30T08:05:00Z'));
await p.click('button:has-text("Жазба қосу")'); await p.fill('[aria-label="Сома"]', '1 200'); await p.click('[data-txform] button:text-is("Тамақ")');
await p.selectOption('[aria-label="Шот"]', 'account:Bank'); await p.click('[data-txform] button:text-is("Сақтау")');
assert.match(await p.locator('[data-account="Bank"]').innerText(), /3 800 ₸/);
// калькулятор: амалды басқанда өріс ашық қалады, ✓ немесе өрістен шығу есептейді (сақталмайды)
{
  const val = () => p.inputValue('[aria-label="Сома"]'), focused = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await p.click('button:has-text("Жазба қосу")'); await p.click('[aria-label="Сома"]'); await p.keyboard.type('2490'); await p.tap('[aria-label="Қосу"]');
  assert.equal(await focused(), 'Сома'); await p.keyboard.type('2550'); assert.equal(await val(), '2490+2550'); await p.waitForFunction(() => /5\s040/.test(document.querySelector('[aria-label="Есептеу"]').innerText)); assert.match(await p.locator('[aria-label="Есептеу"]').innerText(), /5\s040/);
  await p.screenshot({ path: SHOTS + '/calc.png' });
  await p.tap('[aria-label="Есептеу"]'); assert.equal(await val(), '5040');
  await p.tap('[aria-label="Бөлу"]'); await p.keyboard.type('2'); await p.evaluate(() => document.activeElement.blur()); assert.equal(await val(), '2520');
  await p.click('[data-txform] button:text-is("Бас тарту")');
}
// екі санат бірге: сома бөлінеді, екі жазба шығады, жалпы сома өзгермейді (бөлек терезеде)
{
  const c = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, serviceWorkers: 'block', colorScheme: 'dark' }), q = await c.newPage(); q.on('pageerror', (e) => errs.push(e.message));
  await q.clock.setFixedTime(new Date('2026-12-30T08:00:00Z')); await q.goto(URL_ + '#/money');
  const open = () => q.click('button:has-text("Жазба қосу")'), save = () => q.click('[data-txform] button:text-is("Сақтау")'), chip = (n) => q.click(`[data-txform] button:text-is("${n}")`);
  for (const n of ['Сигареты', 'Сладкая вода', 'Такси']) { await open(); await q.fill('[aria-label="Сома"]', '10'); await q.fill('[aria-label="Санат"]', n); await save(); }
  await open(); await q.fill('[aria-label="Сома"]', '4118'); await chip('Сигареты'); await chip('Такси'); await chip('Сладкая вода');
  assert.equal(await q.locator('[data-txform] [aria-pressed="true"].chip').count(), 2);
  await save(); assert.match(await q.locator('[role="alert"]').innerText(), /Әр санатқа/);
  await q.fill('[aria-label="Сигареты: сомасы"]', '3000'); assert.equal(await q.inputValue('[aria-label="Сладкая вода: сомасы"]'), '1118');
  await q.screenshot({ path: SHOTS + '/split.png' }); await save();
  await q.click('button:text-is("Операциялар")'); await q.waitForSelector('[data-tx]'); assert.equal(await q.locator('[data-tx]').count(), 5);
  const text = await q.locator('main').innerText(); assert.match(text, /3 000 ₸/); assert.match(text, /1 118 ₸/); assert.match(text, /шығыс 4 148 ₸/);
  // бар жазбаны бөлу: ескісі азаяды, жаңасы қосылады; қайта басса таңдау алынады
  await q.locator('[data-tx]', { hasText: '3 000' }).click(); await chip('Такси'); await chip('Такси'); assert.equal(await q.locator('[data-split]').count(), 0);
  await chip('Такси'); await q.fill('[aria-label="Такси: сомасы"]', '500'); await save();
  assert.equal(await q.locator('[data-tx]').count(), 6); assert.match(await q.locator('main').innerText(), /шығыс 4 148 ₸/);
  await c.close();
}
await p.click('button:text-is("Операциялар")'); await p.waitForSelector('[data-tx]'); assert.equal(await p.locator('[data-tx]').count(), 5);
await p.selectOption('[aria-label="Санат сүзгісі"]', 'Тамақ'); assert.equal(await p.locator('[data-tx]').count(), 3);
await p.click('main button:text-is("Тағы")'); await p.click('button:text-is("Санаттар")'); await p.click('[data-cat="Тамақ"]'); await p.fill('[aria-label="Санат атауы"]', 'Ас'); await p.click('[data-cateditor] button:text-is("Сақтау")'); await p.waitForSelector('[data-cat="Ас"]'); await p.click('button:text-is("Операциялар")'); await p.waitForSelector('[data-tx]'); await p.selectOption('[aria-label="Санат сүзгісі"]', 'Ас'); assert.equal(await p.locator('[data-tx]').count(), 3);
await p.reload(); await p.waitForSelector('[data-tx]'); assert.match(await p.locator('main').innerText(), /Ас/);
await p.locator('[data-tx]').first().click(); await p.fill('[aria-label="Сома"]', '1300'); await p.click('[data-txform] button:text-is("Сақтау")');
await p.click('button:text-is("Шолу")'); await p.waitForSelector('text=12 ай: кіріс пен шығыс'); assert.match(await p.locator('main').innerText(), /3 700 ₸/);
const fits = async (w) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), w);
await fits('шолу');
const txt = () => p.locator('main').innerText();
assert.match(await p.locator('[data-share]').innerText(), /170%/);
await p.click('[data-period] button:text-is("Тоқсан")'); assert.match(await txt(), /4-тоқсан 2026/); assert.match(await txt(), /1 001 ₸/); await fits('тоқсан');
await p.click('[data-period] button:text-is("Апта")'); assert.match(await txt(), /28\.12\.2026 – 03\.01\.2027/);
await p.click('[data-period] button:text-is("Жыл")'); assert.match(await txt(), /2026 жыл/); assert.equal(await p.locator('[data-strip] button').count(), 8); await fits('жыл');
await p.click('[data-period] button:text-is("Аралық")'); await p.fill('[aria-label="Басталуы"]', '2026-12-02'); await p.fill('[aria-label="Аяқталуы"]', '2026-12-02');
assert.match(await p.locator('[data-donut]').innerText(), /400 ₸/);
await p.click('button:has-text("Сүзгі")'); await p.click('button[aria-pressed]:text-is("Ас")'); await p.click('button:text-is("Таңдалғансыз")'); assert.match(await p.locator('[data-donut]').innerText(), /^[^\d]*0 ₸/);
await p.click('button:text-is("Сүзгіні тазалау")'); await p.click('button:has-text("Сүзгі")');
await p.click('[data-period] button:text-is("Ай")'); await p.waitForSelector('text=Желтоқсан 2026'); await fits('ай');
// санат: иконка, ішкі санат, атын өзгерту
await p.click('main button:text-is("Тағы")'); await p.click('button:text-is("Санаттар")'); await p.click('button:text-is("+ Жаңа санат")');
await p.fill('[aria-label="Санат атауы"]', 'Кофе'); await p.selectOption('[aria-label="Ата-санат"]', 'Ас'); await p.click('[aria-label="Иконка coffee"]'); await p.click('[data-cateditor] button:text-is("Сақтау")');
await p.waitForSelector('[data-cat="Ас / Кофе"]'); assert.equal(await p.locator('[data-cat="Ас / Кофе"] [data-icon="coffee"]').count(), 1);
await p.click('[data-cat="Ас"]'); await p.fill('[aria-label="Санат атауы"]', 'Тағам'); await p.click('[data-cateditor] button:text-is("Сақтау")');
await p.waitForSelector('[data-cat="Тағам / Кофе"]'); await fits('санаттар');
await p.click('button:has-text("Жазба қосу")'); await p.fill('[aria-label="Сома"]', '100'); await p.click('[data-txform] button:text-is("Тағам / Кофе")'); await p.click('[data-txform] button:text-is("Сақтау")');
await p.click('main button:text-is("Шолу")'); await p.click('[data-break="Тағам"]'); assert.match(await p.locator('main').innerText(), /Кофе/);
// капитал: Долги қалдығы, қолмен актив пен кредит, мақсат
await p.click('button:text-is("Капитал")'); await p.waitForSelector('[data-assetform]'); assert.match(await p.locator('main').innerText(), /Қалдығы енгізілмеген шот: Долги/);
await p.click('button:text-is("Қалдық енгізу")'); await p.locator('[data-account="Долги"] button:text-is("Мен қарызбын")').click(); await p.fill('[aria-label="Долги: қазіргі қалдық"]', '600'); await p.locator('[data-account="Долги"] button:text-is("Сақтау")').click();
await p.click('button:text-is("Капитал")');
const add = async (name, group, v) => { await p.fill('[aria-label="Атауы"]', name); await p.selectOption('[aria-label="Тобы"]', group); await p.fill('[aria-label="Бағасы"]', v); await p.click('[data-assetform] button:text-is("Мүлік қосу")'); };
await add('Пәтер', 'property', '10 000 000'); await p.click('button:text-is("Кредит қосу")'); await p.fill('[aria-label="Кредит атауы"]', 'Кредит'); await p.fill('[aria-label="Кредит сомасы"]', '1 000 000'); await p.click('[data-creditform] button:text-is("Қосу")');
// бәрі бір тізімде: шот қарызы 600 + кредит 1 000 000; төлеген сайын азаяды, 0 болса жабылғанға көшеді
assert.match(await p.innerText('[data-credit-total]'), /1 000 600 ₸/); assert.equal(await p.locator('[data-debt-account="Долги"]').count(), 1); assert.equal(await p.locator('h2:has-text("Міндеттемелер"), h2:has-text("Бақылаудағы")').count(), 0);
{ const pay = async (v) => { if (!(await p.locator('[aria-label="Кредит: жаңа баға"]').count())) await p.click('[data-asset="Кредит"] button >> nth=0'); await p.fill('[aria-label="Кредит: жаңа баға"]', v); await p.click('[data-asset="Кредит"] button:text-is("Қалдықты сақтау")'); await p.waitForTimeout(50); };
  await p.screenshot({ path: SHOTS + '/credits.png', fullPage: true }); await pay('400000'); assert.match(await p.innerText('[data-credit-total]'), /400 600 ₸/); await pay('0'); assert.match(await p.innerText('[data-credit-total]'), /^Барлығы қалды\s*600 ₸/); await p.click('text=Жабылғандары (1)'); await pay('1000000'); assert.match(await p.innerText('[data-credit-total]'), /1 000 600 ₸/); }
// Bank 5000 − 1300 − 100 = 3600; Долги −600; 10 000 000 − 1 000 000
// қарыз әдепкіде азайтылмайды; қосса азаяды, екі күйі де сақталады
assert.match(await p.locator('[data-networth]').innerText(), /Капитал\s+10 003 600 ₸/); assert.match(await p.locator('main').innerText(), /Қарыз \(азайтылмаған\)\s+1 000 600 ₸/); await p.screenshot({ path: SHOTS + '/capital-off.png' });
await p.check('text=Қарызды капиталдан азайту');
assert.match(await p.locator('[data-networth]').innerText(), /9 003 000 ₸/);
await p.click('button:text-is("Мақсат қою")'); t = await p.locator('[data-capgoal]').innerText(); assert.match(t, /50 000 000 ₸/); assert.match(t, /18\.0%/); assert.match(t, /40 997 000 ₸/);
await p.clock.setFixedTime(new Date('2026-12-30T08:10:00Z')); await p.click('[data-asset="Пәтер"] button >> nth=0'); await p.fill('[aria-label="Пәтер: жаңа баға"]', '11 000 000'); await p.click('[data-asset="Пәтер"] button:text-is("Бағаны сақтау")');
assert.match(await p.locator('[data-networth]').innerText(), /10 003 000 ₸/); await fits('капитал');
await p.screenshot({ path: SHOTS + '/capital-test.png', fullPage: true });
// депозит калькуляторы шоттарға әсер етпейді
await p.click('main button:text-is("Тағы")'); await p.click('button:text-is("Депозит")'); await p.fill('[aria-label="Бастапқы салым, ₸"]', '1 000 000'); await p.fill('[aria-label="Жылдық мөлшерлеме, %"]', '12');
await p.uncheck('text=Ай сайын толықтыру'); await p.uncheck('text=Капитализация (пайызға пайыз)'); await p.selectOption('[aria-label="Пайыз төленуі"]', '0'); await p.fill('[aria-label="Ашылу күні"]', '2027-01-01');
assert.match(await p.locator('[data-depresult]').innerText(), /1 120 000 ₸/);
assert.equal(await p.locator('[data-terms] tbody tr').count(), 5); assert.equal(await p.locator('[data-months] tbody tr').count(), 12);
await p.click('button:text-is("Салыстыруға сақтау")'); await p.click('[aria-pressed] >> text="24 ай"'); await p.click('button:text-is("Салыстыруға сақтау")');
assert.equal(await p.locator('[data-scenario]').count(), 2); await fits('депозит');
await p.screenshot({ path: SHOTS + '/deposit-test.png', fullPage: true });
await p.click('main button:text-is("Капитал")'); await p.waitForSelector('[data-assetform]'); assert.match(await p.locator('[data-networth]').innerText(), /10 003 000 ₸/);
await p.reload(); await p.waitForSelector('[data-capgoal]'); assert.match(await p.locator('[data-networth]').innerText(), /10 003 000 ₸/);
await p.uncheck('text=Қарызды капиталдан азайту'); await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('[data-capgoal]'); assert.match(await p.locator('[data-networth]').innerText(), /11 003 600 ₸/); assert.match(await p.locator('[data-capgoal]').innerText(), /Қазір: 11 003 600 ₸/);
// қолмен қойылған капитал: екі бетте де бірдей, шығын жазылса да өзгермейді, автоматты есепке қайтады
await p.click('[data-capnumber] button:text-is("Өзгерту")'); assert.equal((await p.inputValue('[aria-label="Капитал сомасы"]')).replace(/\s/g, ''), '11003600');
await p.fill('[aria-label="Капитал сомасы"]', 'абв'); await p.click('[data-capnumber] button:text-is("Сақтау")'); await p.waitForSelector('[data-capnumber] [role=alert]');
await p.fill('[aria-label="Капитал сомасы"]', '4 100 000'); await p.click('[data-capnumber] button:text-is("Сақтау")');
const cap = async () => assert.match(await p.locator('[data-networth]').innerText(), /4 100 000 ₸/); await cap(); assert.match(await p.locator('[data-capgoal]').innerText(), /Қазір: 4 100 000 ₸/); assert.match(await p.locator('[data-capgoal]').innerText(), /8\.2%/); await fits('капитал қолмен'); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: SHOTS + '/capital-manual.png' });
await p.click('button:text-is("Шолу")'); await p.waitForSelector('[data-share]'); await cap(); await p.click('button:has-text("Жазба қосу")'); await p.fill('[aria-label="Сома"]', '700'); await p.selectOption('[aria-label="Шот"]', 'account:Bank'); await p.click('[data-txform] button:text-is("Тағам / Кофе")'); await p.click('[data-txform] button:text-is("Сақтау")'); await p.waitForSelector('[data-txform]', { state: 'detached' }); await cap(); await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: SHOTS + '/overview-manual.png' });
await p.reload(); await p.waitForSelector('[data-networth]'); await cap();
await p.click('[data-capnumber] button:text-is("Өзгерту")'); await p.click('text=Автоматты есепке қайту'); assert.doesNotMatch(await p.locator('[data-networth]').innerText(), /4 100 000/);
assert.deepEqual(errs, []); console.log('✓ money'); await browser.close(); server.close();
