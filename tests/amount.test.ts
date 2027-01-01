import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoUnit, baseOf, clean, presets, sum, unitOf, weekChange } from '../src/lib/amount';
import { targetsIn } from '../src/lib/lifts';
import { withHabits, best } from '../src/lib/pullup';
import { byPart, partKind, partsSum, partsText, readParts, writeParts } from '../src/lib/parts';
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
test('подход, резинка, ағылшын бағыты', () => {
  assert.deepEqual(['Турник 10 утром+ вис 30 сек', '20 приседания УТРОМ 02', '15 отжиманий', '10 minutes English 5/5', '7 минут беговая дорожка', 'Мысленная проработка', 'Кітап 10 бет'].map((t) => partKind(h(t))), ['bar', 'sets', 'sets', 'en', '', '', '']); assert.equal(partKind(h('Турник', { unit: 'off' })), '');
  const p = [{ k: '', n: 10 }, { k: 'r', n: 8 }, { k: 'r', n: 5 }], s = writeParts(p); assert.equal(s, ':10,r:8,r:5'); assert.deepEqual(readParts(s), p); assert.deepEqual(readParts('x,:0,r:-2,,:abc'), []); assert.deepEqual(readParts(undefined), []);
  assert.equal(partsText('bar', p), '3 подход: 10 резинкасыз, 8 резинкамен, 5 резинкамен'); assert.equal(partsSum('bar', p), 'резинкасыз 10 · резинкамен 13 · 3 подход'); assert.deepEqual(byPart(p).get('r'), { n: 13, count: 2, best: 8 });
  assert.equal(partsText('en', readParts('grammar:10,speaking:5')), 'Grammar 10 мин, Speaking 5 мин'); assert.equal(partsText('sets', readParts(':15,:12')), '2 подход: 15, 12');
});
test('турник әдеті жаттығу болып оқылады, екі рет саналмайды', () => {
  const t = [{ id: 't', title: 'Турник 10', negative: false, order: 0, archived: false }, { id: 'p', title: '15 отжиманий', negative: false, order: 1, archived: false }], m = (habit: string, date: string, parts: string, status = 'done') => ({ habit, date, status, amount: 1, parts });
  const l = withHabits([{ id: 'w', date: '2027-01-02', band: false, help: '', sets: '4', note: '', test: false }], t, [m('t', '2027-01-01', ':3,r:8,:5'), m('t', '2027-01-02', ':9,r:6'), m('p', '2027-01-01', ':50'), m('t', '2027-01-03', ''), m('t', '2027-01-04', ':20', 'skip')]);
  assert.deepEqual(l.map((w) => [w.date, w.band, w.sets]), [['2027-01-02', false, '4'], ['2027-01-01', false, '3, 5'], ['2027-01-01', true, '8'], ['2027-01-02', true, '6']]); assert.deepEqual([best(l, false), best(l, true)], [5, 8]);
});
test('мақсат атауындағы межелер', () => {
  assert.deepEqual(targetsIn('27 жыл: 20 рет тұрақты таза тартылу. Приседанияны 50, отжиманияны 30 жеткізіп, техниканы толық меңгеріп'), [['pull', 20], ['squat', 50], ['push', 30]]);
  assert.deepEqual(targetsIn('Турник 1-тоқсан турник таза - 5, отдж- 15, присед - 30'), [['pull', 5], ['squat', 30], ['push', 15]]); assert.deepEqual(targetsIn('50 приседания, 30 отжимание'), [['squat', 50], ['push', 30]]);
  assert.deepEqual(targetsIn('Турник 2027: 15 таза тартылу'), [['pull', 15]]); assert.deepEqual(targetsIn('Турник 1-тоқсан: Бастапқы күш пен техника'), []);
});
