import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize } from '../src/lib/types';
import { MIN, byPart, byWeekday, changes, dayNote, guessKind, levelOf, patternText, patterns, peak, recentFoods, story, sum, type M } from '../src/food/model';

let n = 0; const m = (p: Partial<M> = {}): M => ({ ...DEFAULTS.meal, id: 'meal:' + n++, date: '2027-01-05', time: '13:00', kind: 'lunch', ...p });
const lv = (p: Partial<M>) => levelOf(m(p))?.level ?? null;
test('тоқтық деңгейі: 7 жалғыз өзі артық емес, белгілер бірге қаралады', () => {
  assert.deepEqual(Array.from({ length: 11 }, (_, i) => lv({ full: String(i) })), ['low', 'low', 'low', 'low', 'low', 'normal', 'normal', 'comfort', 'extra', 'over', 'over']); assert.equal(lv({}), null); assert.equal(lv({ full: '0' }), 'low');
  assert.equal(lv({ full: '7', size: 'big' }), 'comfort'); assert.equal(lv({ full: '7', size: 'big', hunger: '1' }), 'comfort', 'өз сезімі жоқ'); assert.equal(lv({ full: '7', more: 'yes' }), 'comfort'); assert.equal(lv({ full: '7', more: 'yes', feel: 'heavy' }), 'extra'); assert.equal(lv({ full: '6', more: 'yes', hunger: '2' }), 'extra'); assert.equal(lv({ full: '8', feel: 'heavy', size: 'big' }), 'over'); assert.equal(lv({ full: '4', more: 'yes', feel: 'heavy' }), 'low'); assert.equal(lv({ full: '9', own: 'comfort' }), 'comfort'); assert.equal(lv({ full: '8', own: 'қате' }), 'extra');
});
test('бос өріс 0 болып есептелмейді, бос күн орташаны бұзбайды', () => {
  const l = [m({ hunger: '6', full: '6' }), m({ time: '19:00', kind: 'dinner', hunger: '', full: '8' }), m({ date: '2027-01-08', hunger: '0', full: '' })], s = sum(l, '2027-01-04', '2027-01-10');
  assert.deepEqual([s.total, s.days, s.perDay, s.hunger, s.full, s.rated, s.hungry, s.good, s.extra, s.none], [3, 2, 1.5, 3, 7, 2, 2, 1, 1, 1]);
  const e = sum([], '2027-01-04', '2027-01-10'); assert.deepEqual([e.total, e.hunger, e.full, e.perDay], [0, null, null, null]); assert.deepEqual(story(e, 'w'), []); assert.deepEqual(patterns([]).enough, false); assert.deepEqual(changes(e, e), []);
});
test('күн, апта, ай шекарасы; бір жазба бір-ақ рет саналады', () => {
  const l = [m({ date: '2027-01-31', time: '23:59' }), m({ date: '2027-02-01', time: '00:00' }), m({ date: '2027-02-28' }), m({ date: '2027-03-01' })]; assert.deepEqual([sum(l, '2027-01-01', '2027-01-31').total, sum(l, '2027-02-01', '2027-02-28').total, sum(l, '2027-01-01', '2027-12-31').total], [1, 2, 4]);
  assert.equal(byPart(l).reduce((a, r) => a + r.of, 0), 0); const r = l.map((x) => ({ ...x, full: '6' })); assert.equal(byPart(r).reduce((a, x) => a + x.of, 0), 4); assert.equal(byWeekday(r).reduce((a, x) => a + x.of, 0), 4);
});
test('кездейсоқ бір жыл: бөлек қайта санаумен бірдей', () => {
  let s = 11; const rnd = (k: number) => (s = (s * 16807) % 2147483647) % k, l: M[] = [];
  for (let i = 0; i < 900; i++) l.push(m({ date: new Date(Date.UTC(2027, 0, 1 + rnd(365))).toISOString().slice(0, 10), time: `${String(rnd(24)).padStart(2, '0')}:${String(rnd(60)).padStart(2, '0')}`, kind: ['breakfast', 'lunch', 'dinner', 'snack'][rnd(4)], hunger: rnd(4) ? String(rnd(11)) : '', full: rnd(4) ? String(rnd(11)) : '', why: rnd(3) ? [['hunger', 'stress', 'bored', 'tired'][rnd(4)]] : [] }));
  for (const [a, b] of [['2027-01-01', '2027-12-31'], ['2027-02-01', '2027-02-28'], ['2027-05-10', '2027-05-16'], ['2027-07-01', '2027-09-30']]) {
    const x = sum(l, a, b); let total = 0, good = 0, extra = 0, fs = 0, fn = 0, emo = 0; const days: Record<string, 1> = {};
    for (const q of l) { if (q.date < a || q.date > b) continue; total++; days[q.date] = 1; if (q.full !== '') { const f = +q.full; fs += f; fn++; if (f >= 5 && f <= 7) good++; if (f >= 8) extra++; } if (['stress', 'bored', 'tired'].includes(q.why[0])) emo++; }
    assert.deepEqual([x.total, x.good, x.extra, x.days, x.full, x.emotional], [total, good, extra, Object.keys(days).length, Math.round((fs / fn) * 10) / 10, emo]); assert.equal(Object.values(x.kinds).reduce((p, q) => p + q, 0), total); assert.equal(Object.values(x.levels).reduce((p, q) => p + q, 0), x.rated);
  }
  // кездейсоқ деректен жалған заңдылық шықпауы керек
  assert.deepEqual(patterns(l).found.filter((p) => p.a.of > 100 && p.b.of > 100), []);
});
test('заңдылық: дерек аз болса айтылмайды, бар болса дәл сандармен', () => {
  const few = Array.from({ length: MIN - 1 }, () => m({ phone: 'yes', full: '9' })), base = Array.from({ length: 10 }, () => m({ phone: 'no', full: '6' })); assert.equal(patterns([...few, ...base]).found.some((p) => p.key === 'phone'), false); assert.ok(patterns([...few, ...base]).waiting.includes('Телефон қарап жегенде'));
  const p = patterns([...few, m({ phone: 'yes', full: '6' }), ...base]).found.find((x) => x.key === 'phone')!; assert.deepEqual([p.a.n, p.a.of, p.a.pct, p.b.n, p.b.of, p.diff], [4, 5, 80, 0, 10, 80]); assert.match(patternText(p), /5 жазбаның 4-інде \(80%\)/);
  const sport = patterns([...Array.from({ length: 5 }, () => m({ date: '2027-01-06', full: '6' })), ...Array.from({ length: 5 }, () => m({ date: '2027-01-07', full: '9' }))], new Set(['2027-01-06'])).found.find((x) => x.key === 'sport')!; assert.equal(sport.diff, -100);
});
test('мәтін, түрін болжау, соңғы тамақтар, ең жиі уақыт, салыстыру', () => {
  assert.deepEqual([guessKind('08:00', []), guessKind('13:00', []), guessKind('19:30', []), guessKind('23:00', []), guessKind('13:30', [m()])], ['breakfast', 'lunch', 'dinner', 'snack', 'snack']);
  assert.deepEqual(recentFoods([m({ food: 'Палау' }), m({ food: 'палау ' }), m({ food: 'Шай', kind: 'snack' }), m({ food: ' ' })], 'lunch'), ['палау', 'Шай']);
  const l = [...Array.from({ length: 6 }, () => m({ time: '20:00', full: '9', hunger: '2', why: ['stress'] })), ...Array.from({ length: 6 }, () => m({ full: '6' }))], s = sum(l, '2027-01-01', '2027-01-31'); assert.equal(peak(byPart(l))!.key, 'evening'); assert.equal(peak(byPart(l.slice(6))), null);
  assert.match(story(s, 'w').join(' '), /12 рет[\s\S]*12 жазбаның 6-інде қалыпты не жайлы тоқтық, 6-інде артық[\s\S]*\(6\/6\): кешке[\s\S]*стресс \(6\)/); assert.match(dayNote(s), /20:00 кезінде тоқтық 9 болды: аштық 2, себебі стресс/); assert.doesNotMatch(story(s, 'w').join(' ') + dayNote(s), /кінә|ұят|нашар/);
  const c = changes(s, sum(l.slice(3), '2027-01-01', '2027-01-31')); assert.deepEqual([c[0].now, c[0].before, c[0].good], [50, 33, false]);
});
test('normalize: қате уақыт қабылданбайды, белгісіз өріс сақталады', () => {
  const r = (d: object) => normalize({ id: 'meal:1', kind: 'meal', updatedAt: 1, data: { date: '2027-01-05', time: '09:05', ...d } }); assert.equal(r({ time: '25:00' }), null); assert.equal(r({ date: '2027-02-30' }), null); const x = r({ why: ['stress', 5], hunger: 7, жаңа: 'q' })!.data as any; assert.deepEqual([x.why, x.hunger, x['жаңа']], [['stress'], '', 'q']);
});
