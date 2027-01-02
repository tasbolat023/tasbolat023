import test from 'node:test';
import assert from 'node:assert/strict';
import { isDrink } from '../src/lib/quit';
import { AGES, ageAt, birthday, dateAt, grid, okTimes, stats, timesLeft, until, hoursLeft, weekOf } from '../src/lifecal/model';

const D = 86400000, iso = (t: number) => new Date(t).toISOString().slice(0, 10), T = (s: string) => Date.parse(s + 'T00:00:00Z');
test('жас, күн саны, келесі туған күн: күн-күнімен қайта санау', () => {
  for (const b of ['1960-02-29', '1961-03-01', '1990-12-31', '2000-01-01', '1999-08-15']) {
    const [y, m, d] = b.split('-').map(Number); let age = 0, n = 0;
    for (let t = T(b); t <= T('2032-03-02'); t += D, n++) {
      const s = iso(t), yy = +s.slice(0, 4), leap = new Date(Date.UTC(yy, 1, 29)).getUTCMonth() === 1, bd = m === 2 && d === 29 && !leap ? `${yy}-02-28` : `${yy}-${b.slice(5)}`;
      if (s === bd && yy > y) age++;
      if (n % 7 === 0 || s === bd) { const r = stats(b, 80, s); assert.equal(r.age, age, b + s); assert.equal(r.lived, n); assert.equal(r.nextIn === 0, s === bd && n > 0 || n === 0); assert.ok(r.nextIn <= 366); }
    }
  }
});
test('болжамды жас: қалған күн, пайыз, асып кету', () => {
  const s = stats('1960-02-29', 80, '2027-03-01'); assert.deepEqual([s.age, s.text, s.lived, s.end, s.left], [67, '67 жыл 0 ай 1 күн', 24472, '2040-02-29', 4748]); assert.equal(s.lived + s.left, (T('2040-02-29') - T('1960-02-29')) / D);
  const o = stats('1930-01-01', 80, '2027-03-01'); assert.deepEqual([o.over, o.left, o.pct], [true, 0, 100]); assert.equal(birthday('1960-02-29', 65), '2025-02-28');
});
test('межелер: қалған және өткен', () => {
  const u = until('1998-05-17', 30, '2027-03-01'); assert.deepEqual([u.date, u.done, u.years, u.months, u.rest, u.days, u.allMonths], ['2028-05-17', false, 1, 2, 16, 443, 14]);
  assert.deepEqual(AGES.map((a) => until('1990-05-17', a, '2027-03-01').done), [true, false, false, false]); assert.equal(until('1997-03-01', 30, '2027-03-01').done, true);
});
test('тор: әр күн дәл бір шаршыда', () => {
  for (const b of ['1960-02-29', '1998-05-17']) for (const d of ['weeks', 'months', 'years'] as const) {
    const g = grid(b, 80, '2027-03-01', d, ['2000-01-11']); let next = 0; for (const c of g.cells) { assert.equal(c.from, next); assert.ok(c.to >= c.from && c.col < g.cols && c.row < g.rows); next = c.to + 1; }
    assert.equal(dateAt(b, next), birthday(b, 80)); assert.equal(g.cells.filter((c) => c.state === 'today').length, 1); assert.equal(g.cells.filter((c) => c.event).length, 1);
  }
  assert.equal(ageAt('1960-02-29', '2027-02-28'), 67); assert.equal(grid('1930-01-01', 80, '2027-03-01', 'months').rows, 98);
});

test('сусын атауынан танылады', () => {
  for (const t of ['Cola Zero', 'Coca-Cola', 'Кола ішу', 'Қара шай', 'Пепси', 'Кофе', 'Газдалған сусын', 'Энергетик']) assert.ok(isDrink(t), t);
  for (const t of ['Шоколад', 'Школа', 'Темекі', 'Сокращение', 'Телефон', 'Фастфуд']) assert.ok(!isDrink(t), t); assert.ok(isDrink('Басқа', '🥤'));
});

test('әлі қанша рет: жиілік × қалған күн', () => {
  assert.equal(timesLeft(1, 'week', 70), 10); assert.equal(timesLeft(2, 'week', 69), 19); assert.equal(timesLeft(0.5, 'year', 3653), 5); assert.equal(timesLeft(1, 'month', 365.2425), 12);
  for (const [n, per, d] of [[1, 'week', 0], [0, 'week', 99], [-1, 'year', 999], [NaN, 'month', 99], [1, 'week', -5]] as const) assert.equal(timesLeft(n, per, d), 0);
  assert.ok(!okTimes(0) && !okTimes(1001) && okTimes(0.5));
});

test('апта бағасы: шаршы дұрыс аптаға түседі, сағат дұрыс', () => {
  assert.equal(weekOf('2027-01-02', '2027-01-08'), '2027-01-04'); assert.equal(weekOf('2026-12-28', '2027-01-03'), '2026-12-28');
  for (const b of ['1960-02-29', '2002-02-23', '1998-05-17']) { const full = grid(b, 80, '2027-03-01', 'weeks').cells.filter((c) => c.to - c.from === 6).map((c) => weekOf(dateAt(b, c.from), dateAt(b, c.to))); assert.equal(new Set(full).size, full.length, 'екі толық шаршы бір аптаға түспейді'); }
  const at = (s: string) => hoursLeft(Date.parse(s + '+05:00')); assert.equal(at('2027-01-04T00:00:00'), 168); assert.equal(at('2027-01-03T23:30:00'), 0); assert.equal(at('2027-01-02T19:27:00'), 28);
});
