import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize, type PAct, type Path } from '../src/lib/types';
import { acts, advice, eta, finishOf, pace, points, share, verdict, type X } from '../src/effect/path';
const T = '2027-02-01', path = (p: Partial<Path> = {}): Path => ({ ...DEFAULTS.path, title: 'Т', b: 'Еркін сөйлеу', from: 2, to: 10, start: '2027-01-02', ...p });
const act = (p: Partial<PAct> = {}): PAct => ({ title: 'Ә', n: 3, per: 'week', mins: 0, fit: 'yes', track: '', from: '2027-01-02', order: 1, log: {}, ...p }), one = (p: Partial<PAct>): X => acts(path({ acts: { a: act(p) } }))[0];
const E = (p: Path, t = T) => eta(p, points(p), t);
test('мерзім: өсу де, азаю да; дерек аз болса айтылмайды', () => {
  assert.equal(E(path()).kind, 'wait'); assert.equal(E(path({ marks: { '2027-01-10': 4 } })).kind, 'wait', '14 күн толмаған');
  const e = E(path({ marks: { '2027-02-01': 4 } })); assert.deepEqual([e.kind, e.date], ['date', '2027-05-02'], '30 күнде +2, қалғаны 6 → 90 күн');
  const w = E(path({ from: 100, to: 85, unit: 'кг', marks: { '2027-02-01': 97 }, due: '2027-05-01' })); assert.deepEqual([w.date, w.late], ['2027-06-01', 31]);
  assert.equal(E(path({ marks: { '2027-02-01': 2 } })).kind, 'still'); assert.equal(E(path({ marks: { '2027-02-01': 1 } })).kind, 'back'); assert.equal(E(path({ from: 100, to: 85, marks: { '2027-02-01': 84 } })).kind, 'done'); assert.equal(E(path({ marks: { '2027-02-01': 2.01 } })).kind, 'still', '10 жылдан көп'); assert.equal(E(path({ marks: { '2028-01-01': 9 } })).kind, 'wait', 'болашақ белгі есептелмейді');
  assert.deepEqual([share(path({ from: 100, to: 80 }), 95), share(path(), 1), share(path(), 11)], [25, 0, 100]);
  assert.deepEqual(points(path({ body: true, from: 103, to: 85 }), [{ date: '2027-01-20', weight: 101 }, { date: '2026-12-01', weight: 99 }, { date: '2027-01-21', weight: 0 }]), [['2027-01-02', 103], ['2027-01-20', 101]]);
});
test('әрекет бағасы: тікелейлігі мен жиілігі', () => {
  const log = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['2027-01-' + String(6 + i * 2).padStart(2, '0'), 1]));
  assert.equal(pace(one({ log }), T), 100); assert.equal(verdict(one({ log }), T).tone, 'ok'); assert.equal(verdict(one({}), T).text, 'Дұрыс әрекет, бірақ сирек'); assert.equal(pace(one({ from: '2027-01-30' }), T), null); assert.equal(pace(one({ n: 0 }), T), null);
  assert.equal(verdict(one({ fit: 'half', log }), T).tone, 'mid'); assert.equal(verdict(one({ fit: 'no', log }), T).tone, 'bad'); assert.equal(verdict(one({ fit: '' }), T).tone, 'none');
  const pool = one({ per: 'total', n: 10, from: '2027-01-13', log: { '2027-01-15': 2, '2027-01-20': 2 } }); assert.equal(finishOf(pool, T), '2027-03-03', '20 күнде 4, қалған 6 → 30 күн'); assert.equal(verdict(one({ per: 'total', n: 2, log: { [T]: 2 } }), T).text, 'Жоспар орындалды');
  const h = acts(path({ acts: { a: act({ track: 't' }) } }), () => new Map([['2026-12-31', 1], ['2027-01-05', 1]]))[0]; assert.equal(h.total, 1);
});
test('кеңес: тікелей әрекет жоқ болса соны айтады, үштен аспайды', () => {
  const p = path({ acts: { a: act({ fit: 'half' }) } }), t = advice(p, acts(p), E(p), T); assert.match(t[0], /тікелей апармайды/);
  const q = path({ marks: { [T]: 2 }, acts: { a: act({ fit: '' }), b: act({ fit: 'no' }), c: act({}) } }); assert.equal(advice(q, acts(q), E(q), T).length, 3); assert.match(advice(path(), [], E(path()), T)[0], /әрекет қосыңыз/);
});
test('қате дерек жазбаны бұзбайды', () => { const r = normalize({ id: 'path:1', kind: 'path', data: { title: 'a', marks: { x: 1, [T]: 3 }, acts: { a: { title: 'b', log: { [T]: 'z', '2027-01-01': 2 }, fit: 'q' }, c: 5 } } })!.data as Path; assert.deepEqual(r.marks, { [T]: 3 }); assert.deepEqual(Object.keys(r.acts), ['a']); assert.deepEqual([r.acts.a.log, r.acts.a.fit, r.acts.a.per], [{ '2027-01-01': 2 }, '', 'week']); });
