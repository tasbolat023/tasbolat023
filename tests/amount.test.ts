import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoUnit, baseOf, clean, presets, sum, unitOf, weekChange } from '../src/lib/amount';
const h = (title: string, x = {}) => ({ title, ...x });
test('өлшем мен ең азы атауынан танылады, қолмен қойылғаны басым', () => {
  const t = (s: string) => [autoUnit(h(s)), baseOf(h(s))];
  assert.deepEqual(t('7 минут беговая дорожка'), ['мин', 7]); assert.deepEqual(t('20 приседания УТРОМ 02'), ['рет', 20]); assert.deepEqual(t('15 отжиманий'), ['рет', 15]);
  assert.deepEqual(t('Чтение 30 минут в день'), ['мин', 30]); assert.deepEqual(t('Турник 10 утром+ вис 30 сек'), ['рет', 10]); assert.deepEqual(t('Кітап 10 бет'), ['бет', 10]); assert.deepEqual(t('Кітап оқу'), ['бет', 0]); for (const s of ['Мысленная проработка', 'Ағылшын тілі', 'Английский язык', 'English']) assert.deepEqual(t(s), ['мин', 0], s); assert.deepEqual(t('Английский 20 минут'), ['мин', 20]);
  for (const s of ['Заправить постель', 'Кайдзен Час', 'Проработка', 'Не убегать от проблем']) assert.equal(autoUnit(h(s)), '', s);
  assert.equal(unitOf(h('15 отжиманий', { unit: 'off' })), ''); assert.equal(baseOf(h('15 отжиманий', { unit: 'off' })), 0); assert.equal(unitOf(h('Беговая', { unit: 'км' })), 'км'); assert.equal(baseOf(h('Дорожка', { base: 9 })), 9); assert.equal(autoUnit(h('Бег', { negative: true })), '');
});
test('қосынды: саны жазылмаған күн бөлек, жасанды сан қосылмайды', () => {
  const a = new Map([['2027-01-01', 7], ['2027-01-02', 9], ['2027-01-03', 0], ['2027-01-04', 60], ['2027-01-05', 15]]), s = sum(a);
  assert.deepEqual([s.total, s.days, s.blank, s.best, s.bestDay, s.avg], [91, 4, 1, 60, '2027-01-04', 22.8]); assert.equal(sum(a, '2027-01-04', '2027-01-10').total, 75);
  assert.equal(sum(new Map([['2027-01-01', 0.1], ['2027-01-02', 0.2]])).total, 0.3); assert.deepEqual(['1,5', '-3', 'x', NaN, 1e9].map(clean), [1.5, 0, 0, 0, 0]);
  // 05.01.2027 — сейсенбі: дүйсенбі мен сейсенбі ғана салыстырылады
  const w = new Map([['2026-12-28', 10], ['2026-12-29', 10], ['2026-12-31', 99], ['2027-01-04', 60], ['2027-01-05', 15]]); assert.deepEqual(weekChange(w, '2027-01-05'), { now: 75, before: 20, known: true, diff: 55 });
  assert.equal(weekChange(new Map([['2027-01-05', 5]]), '2027-01-05').known, false);
  const p = presets(h('7 минут бег'), a, 9); assert.ok(p.includes(7) && p.includes(9) && p.length <= 6); assert.deepEqual(p, [...p].sort((x, y) => x - y));
});
