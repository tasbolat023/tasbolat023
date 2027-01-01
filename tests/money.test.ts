// Қаржы есептері: күтілген сандар формуладан бөлек есептеледі (жасанды деректер)
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcDeposit, type DepInput } from '../src/lib/deposit';
import { snapshot, history, forecast, change, monthEnd } from '../src/lib/capital';
import { balanceOf, periodKey, inPeriod } from '../src/lib/money';
import { periodOf, shiftPeriod, cumulative } from '../src/lib/period';

const base: DepInput = { initial: 1_000_000, rate: 12, months: 12, topup: 0, topupDay: 1, capitalize: false, every: 0, start: '2027-01-01' };
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const kop = (n: number) => Math.round(n * 100) / 100;

test('депозит: капитализациясыз бір жыл = дәл 12%', () => {
  const r = calcDeposit(base);
  assert.equal(r.interest, 120000); assert.equal(r.balance, 1120000); assert.equal(r.rows.length, 12); assert.equal(r.effective, 12);
});
test('депозит: ай сайынғы капитализация', () => {
  let b = 1_000_000; for (const d of DAYS) b = kop(b + (b * 0.12 * d) / 365);
  const r = calcDeposit({ ...base, capitalize: true, every: 1 });
  assert.equal(r.balance, kop(b));
  assert.equal(r.effective.toFixed(4), '12.6825');
});
test('депозит: толықтыру сол күннен пайыз алады', () => {
  const r = calcDeposit({ ...base, initial: 0, topup: 100_000, topupDay: 2, every: 1 });
  assert.equal(r.topups, 1_200_000);
  // 2-күні түскен ақшаға сол айда бір күн кем пайыз
  let exp = 0, body = 0; for (const d of DAYS) { exp = kop(exp + kop((body * 0.12 * 1) / 365 + ((body + 100_000) * 0.12 * (d - 1)) / 365)); body += 100_000; }
  assert.equal(r.interest, exp);
  assert.equal(r.balance, kop(1_200_000 + exp));
});
test('депозит: тоқсан сайын төлеу, мерзім толық бөлінбесе соңында төленеді', () => {
  const r = calcDeposit({ ...base, months: 4, capitalize: true, every: 3 });
  assert.deepEqual(r.rows.map((x) => x.interest > 0), [false, false, true, true]);
});
test('депозит: 31-і күні толықтыру қысқа айда соңғы күнге түседі', () => {
  assert.equal(calcDeposit({ ...base, topup: 10, topupDay: 31 }).topups, 120);
});

const acc = (id: string, kind: string, balance: number, balanceDate = '2026-12-30') => ({ id, name: id, kind, balance, balanceDate, balanceAt: 1000 });
const tx = (date: string, type: any, amount: number, account: string, toAccount = '', created = 1) => ({ id: date + type + amount + account, date, type, amount, account, toAccount, category: '', note: '', payee: '', source: '', created });

test('қалдық: кері және алға есептеу, аударым капиталды өзгертпейді', () => {
  const a = acc('k', 'bank', 1000), list = [tx('2026-11-10', 'income', 300, 'k'), tx('2026-12-05', 'expense', 100, 'k'), tx('2026-12-31', 'income', 50, 'k', '', 2000)];
  assert.equal(balanceOf(a, list, '2026-10-31'), 800);
  assert.equal(balanceOf(a, list, '2026-11-30'), 1100);
  assert.equal(balanceOf(a, list, '2026-12-30'), 1000);
  assert.equal(balanceOf(a, list, '2026-12-31'), 1050);
  const two = [acc('k', 'bank', 1000), acc('d', 'deposit', 500)];
  const move = [tx('2026-12-10', 'transfer', 400, 'k', 'd')];
  assert.equal(snapshot(two, move, [], [], '2026-12-01').net, 1500);
  assert.equal(snapshot(two, move, [], [], '2026-12-30').net, 1500);
});
test('капитал: актив − міндеттеме, теріс шот міндеттемеге, баға тарихы', () => {
  const accounts = [acc('k', 'bank', 100.1), acc('c', 'cash', 200.2), acc('debt', 'debt', -50)];
  const items = [{ id: 'car', name: 'Көлік', group: 'car' }, { id: 'cr', name: 'Кредит', group: 'credit' }];
  const values = [{ id: '1', asset: 'car', date: '2026-10-01', value: 1000, at: 1 }, { id: '2', asset: 'car', date: '2026-12-01', value: 900, at: 2 }, { id: '3', asset: 'cr', date: '2026-11-15', value: 300, at: 3 }];
  const s = snapshot(accounts, [], items, values, '2026-12-30');
  assert.equal(s.A, 1200.3); assert.equal(s.L, 350); assert.equal(s.net, 850.3);
  const h = history(accounts, [tx('2026-01-05', 'income', 1, 'x')], items, values, '2026-12-30');
  assert.equal(h.from, '2026-11'); // кредиттің бағасы 11-айдан ғана белгілі
  assert.deepEqual(h.points.map((p) => p.month), ['2026-11', '2026-12']);
  assert.equal(change(h.points, '2025-12'), null);
  assert.equal(monthEnd('2026-02'), '2026-02-28');
});
test('қалдығы жоқ шот болса тарих пен болжам шықпайды', () => {
  assert.equal(history([acc('k', 'bank', 0, '')], [], [], [], '2026-12-30').points.length, 0);
});
test('мақсат болжамы: соңғы 12 айдың орташа өсімі', () => {
  const points = Array.from({ length: 13 }, (_, i) => ({ month: i < 1 ? '2025-12' : `2026-${String(i).padStart(2, '0')}`, net: 1_000_000 + i * 500_000 }));
  const f = forecast(points, 50_000_000, '2026-12-30')!;
  assert.equal(f.growth, 6_000_000); assert.equal(f.pace, 500_000); assert.equal(f.left, 43_000_000); assert.equal(f.need, 86); assert.equal(f.when, '2034-02'); assert.equal(f.pct.toFixed(2), '14.00');
  assert.equal(forecast(points.slice(-2), 50_000_000, '2026-12-30')!.need, null);
});
test('кезең: ай, тоқсан, жыл', () => {
  assert.equal(periodKey('2026-12', 3), '2026-Q4'); assert.equal(periodKey('2026-03', 3), '2026-Q1'); assert.equal(periodKey('2026-12', 12), '2026');
  assert.ok(inPeriod('2026-10-01', '2026-Q4')); assert.ok(!inPeriod('2026-09-30', '2026-Q4')); assert.ok(!inPeriod('2025-12-31', '2026-Q4')); assert.ok(inPeriod('2026-06-15', '2026'));
});
test('талдау кезеңі: апта, тоқсан, аралық және өткенмен салыстыру', () => {
  assert.deepEqual(periodOf('w', '2026-12-30'), { unit: 'w', from: '2026-12-28', to: '2027-01-03' });
  assert.deepEqual(periodOf('q', '2026-12-30'), { unit: 'q', from: '2026-10-01', to: '2026-12-31' });
  assert.deepEqual(shiftPeriod(periodOf('m', '2026-03-15'), -1), { unit: 'm', from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(shiftPeriod(periodOf('c', '2026-12-11', '2026-12-20'), -1), { unit: 'c', from: '2026-12-01', to: '2026-12-10' });
  const rows = [{ date: '2026-11-05', amount: 100 }, { date: '2026-11-30', amount: 900 }, { date: '2026-12-05', amount: 150 }];
  const m = periodOf('m', '2026-12-10');
  const c = cumulative(rows, m, shiftPeriod(m, -1), '2026-12-10');
  assert.equal(c.now, 150); assert.equal(c.before, 100); assert.ok(c.partial); assert.equal(c.points[10].now, null);
  assert.equal(cumulative(rows, m, shiftPeriod(m, -1), '2027-01-05').before, 1000);
});

test('үтірмен не бос орынмен жазылған сома', async () => {
  const { toNumber } = await import('../src/lib/money');
  for (const s of ['4100000', '4,100,000', '4 100 000', '4.100.000', '4 100 000 ₸']) assert.equal(toNumber(s), 4100000, s);
  assert.equal(toNumber('14,5'), 14.5);
  assert.equal(toNumber('12.125', true), 12.125);
  assert.ok(Number.isNaN(toNumber('abc')));
  assert.ok(Number.isNaN(toNumber('')));
});

test('бақылаудағы кредит капиталдан азайтылмайды', async () => {
  const { snapshot } = await import('../src/lib/capital');
  const items = [{ id: 'a', name: 'ақша', group: 'other' }, { id: 'k', name: 'кредит', group: 'tracked' }];
  const values = [{ id: '1', asset: 'a', date: '2027-01-01', value: 1000, at: 1 }, { id: '2', asset: 'k', date: '2027-01-01', value: 300, at: 1 }];
  const s = snapshot([], [], items, values, '2027-01-02');
  assert.equal(s.net, 1000);
  assert.equal(s.L, 0);
  assert.equal(s.tracked[0].value, 300);
});

test('«1.500» мыңдық, пайыз бөлшек болып оқылады', async () => {
  const { toNumber } = await import('../src/lib/money');
  for (const [a, b] of [['1.500', 1500], ['14.500 ₸', 14500], ['1.5', 1.5], ['0.500', 0.5], ['12,5', 12.5], ['1500.50', 1500.5]] as const) assert.equal(toNumber(a), b, a);
  assert.equal(toNumber('14.125', true), 14.125); assert.equal(toNumber('14,125', true), 14.125);
});

test('қарыз капиталдан азайтылмайды, қаласа қосады', async () => {
  const { snapshot, history } = await import('../src/lib/capital');
  const accounts: any = [{ id: 'k', name: 'Карта', kind: 'bank', balance: 4103500, balanceDate: '2026-12-01', balanceAt: 0 }, { id: 'd', name: 'Долги', kind: 'debt', balance: -350000, balanceDate: '2026-12-01', balanceAt: 0 }];
  const a = snapshot(accounts, [], [], [], '2026-12-31', false), b = snapshot(accounts, [], [], [], '2026-12-31', true);
  assert.deepEqual([a.net, a.L, b.net], [4103500, 350000, 3753500]);
  assert.equal(history(accounts, [], [], [], '2026-12-31', false).points.pop()!.net, 4103500);
});

test('қолмен қойылған капитал операциядан өзгермейді, тарихы күнімен қалады', async () => {
  const { manualAt, withManual, MANUAL } = await import('../src/lib/capital');
  const v: any = [{ id: '1', asset: MANUAL, date: '2026-11-20', value: 4000, at: 1 }, { id: '2', asset: MANUAL, date: '2027-01-05', value: 4500, at: 2 }, { id: '3', asset: 'x', date: '2027-01-06', value: 9, at: 3 }];
  assert.equal(manualAt(v, '2026-11-19'), undefined); assert.equal(manualAt(v, '2026-12-31')!.value, 4000); assert.equal(manualAt(v, '2027-02-01')!.value, 4500);
  const p = [{ month: '2026-10', net: 1 }, { month: '2026-11', net: 2 }, { month: '2026-12', net: 3 }, { month: '2027-01', net: 4 }];
  assert.deepEqual(withManual(p, v, '2027-01-10').map((x) => x.net), [1, 4000, 4000, 4500]); assert.equal(withManual(p, [], '2027-01-10'), p);
});

test('калькулятор: амал реті, пішім, қате', async () => {
  const { calc, addOp, split } = await import('../src/lib/calc'), v = (s: string) => calc(s).value;
  for (const [s, n] of [['1200+500', 1700], ['1 200 + 500×2', 2200], ['1000-200-300', 500], ['1000−200*2', 600], ['900/3+1', 301], ['1000÷3', 333.33], ['100+', 100], ['100+−50', 50], ['4,100,000+1', 4100001], ['14,5+0,5', 15], ['0,1+0,2', 0.3], ['700', 700], ['1200 ₸', 1200], ['10×', 10], ['5/0', 0], ['100-500', 0], ['+5', 0], ['abc', 0], ['', 0], ['1+x', 1], ['12a+3', 0]] as [string, number][]) assert.equal(v(s), n, s);
  assert.equal(calc('700').busy, false); assert.equal(calc('700+').busy, true); assert.deepEqual([addOp('', '+'), addOp('5', '+'), addOp('5+', '×'), addOp('5 ', '−')], ['', '5+', '5×', '5−']);
  const P = (...a: [string, string][]) => a.map(([category, amount]) => ({ category, amount })), a = split('3000', P(['A', '1200'], ['B', '500'], ['C', ''])); assert.deepEqual([a.rows.map((r) => r.amount), a.sum, a.error, a.rows[2].auto], [[1200, 500, 1300], 3000, '', true]);
  assert.deepEqual([split('', P(['A', '1000+200'], ['B', '500'])).sum, split('', P(['A', '1000+200'], ['B', '500'])).error], [1700, '']); assert.match(split('', P(['A', '5'], ['B', ''])).error, /Әр санаттың/); assert.match(split('1000', P(['A', ''], ['B', ''])).error, /Әр санаттың/); assert.match(split('1000', P(['A', '800'], ['B', '100'])).error, /100 ₸ бөлінбей/); assert.match(split('1000', P(['A', '800'], ['B', '300'])).error, /100 ₸ көп/); assert.match(split('1000', P(['A', '1000'], ['B', ''])).error, /Әр санаттың/); assert.match(split('1000', P(['A', ''])).error, /Кемі екі/); assert.match(split('', P(['A', 'x'], ['B', '5'])).error, /«A»/);
});
