import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWayOfLife, streak, bestStreak, stats } from '../src/lib/track';

const csv = '"Дата","Жүгіру","Заметки (Жүгіру)","Оқу","Заметки (Оқу)"\n01.03.2026,Зеленый,,-,\n02.03.2026,Зеленый,,Синий,\n03.03.2026,Красный,,Зеленый,\n04.03.2026,Зеленый,,Зеленый,\n';

test('Way of Life CSV оқылады, ескертпе бағандары әдет емес', () => {
  const p = parseWayOfLife(csv);
  assert.deepEqual(p.habits.map((h) => h.title), ['Жүгіру', 'Оқу']);
  assert.equal(p.days, 4);
  assert.equal(p.from, '2026-03-01');
  assert.equal(p.errors.length, 0);
  assert.deepEqual(p.habits[1].marks[0], ['2026-03-02', 'skip']);
  assert.throws(() => parseWayOfLife('a,b\n1,2'));
});

test('қатарынан күндер мен пайыз', () => {
  const m = new Map(parseWayOfLife(csv).habits[0].marks);
  assert.equal(streak(m, '2026-03-05'), 1);
  assert.equal(bestStreak(m), 2);
  assert.equal(stats(m).pct, 75);
  assert.equal(stats(m, '2027-01-01').pct, null);
});
