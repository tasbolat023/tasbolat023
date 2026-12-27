import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/lib/dates';
import { normalize } from '../src/lib/types';
import { mergeRemote } from '../src/lib/merge';
import { progressOf, goalsIn } from '../src/lib/stats';

test('права мерзімі', () => {
  const S = '2024-01-01', E = '2031-01-01';
  assert.equal(D.termStats(S, E, S).passed, 0);
  assert.equal(D.termStats(S, E, E).left, 0);
  assert.equal(D.termStats(S, E, E).passedYMD, '7 жыл 0 ай 0 күн');
  for (let d = S; d <= E; d = D.addDays(d, 1)) { const t = D.termStats(S, E, d); assert.equal(t.passed + t.left, 2557); }
});
test('2027 және кібісе жыл', () => {
  assert.deepEqual([2027, 2028, 2100].map(D.daysInYear), [365, 366, 365]);
  assert.equal(D.WEEKDAYS[D.weekday('2027-01-15')], 'Жұма');
  assert.equal(D.todayKZ(Date.parse('2026-12-31T19:00:00Z')), '2027-01-01');
});
test('12+1: дүйсенбі–жексенбі, үзіліссіз', () => {
  const c = D.cycles(2027);
  assert.equal(c[0].start, '2027-01-04');
  assert.equal(c[3].end, '2028-01-02');
  const weeks = c.flatMap((x) => x.weeks);
  assert.equal(weeks.length, 52);
  weeks.forEach((w, i) => { assert.equal(D.weekday(w.start), 0); assert.equal(D.weekday(w.end), 6); if (i) assert.equal(w.start, D.addDays(weeks[i - 1].end, 1)); });
  assert.equal(weeks.filter((w) => w.rest).length, 4);
});
const rec = (updatedAt: number, text: string, dirty = false) => normalize({ id: 'entry:2027-01-15', kind: 'entry', data: { date: '2027-01-15', text }, updatedAt, dirty })!;
test('біріктіру: жаңасы жеңеді, жіберілмегені жоғалмайды', () => {
  assert.equal(mergeRemote(rec(5, 'a'), rec(3, 'b')).take, null);
  const m = mergeRemote(rec(3, 'local', true), rec(9, 'remote'));
  assert.equal(m.take!.data && (m.take!.data as any).text, 'remote');
  assert.equal((m.conflict!.data as any).text, 'local');
  assert.equal(mergeRemote(rec(3, 'x', false), rec(9, 'y')).conflict, null);
});
test('жарамсыз дерек қабылданбайды', () => {
  assert.equal(normalize({ id: 'x', kind: 'nope', data: {} }), null);
  assert.equal(normalize({ id: 'x', kind: 'entry', data: { date: '2027-02-30' } }), null);
  assert.deepEqual((normalize({ id: 'x', kind: 'entry', data: { date: '2027-02-01', fields: { a: 5, b: 'ok' } } })!.data as any).fields, { b: 'ok' });
});
test('мақсат иерархиясының прогресі', () => {
  const g = (id: string, level: any, parentId: string | null) => ({ id, level, parentId, title: id, status: 'todo' as const, progress: 10, year: 2027, quarter: 1, month: 2, description: '', category: '', result: '', deadline: '' });
  const goals = [g('y', 'year', null), g('q', 'quarter', 'y'), g('m', 'month', 'q')];
  const tasks = [{ id: '1', title: '', due: '', done: true, goalId: 'm' }, { id: '2', title: '', due: '', done: false, goalId: 'm' }];
  assert.equal(progressOf(goals[0], goals, tasks), 50);
  assert.equal(goalsIn(goals, 'month', '2027-02-01', '2027-02-28').length, 1);
  assert.equal(goalsIn(goals, 'quarter', '2027-04-01', '2027-06-30').length, 0);
});

import { periods, savings, sum, fullDays, length, DAY as QDAY } from '../src/lib/quit';
test('зиянды әдет: 30 күн × 700, шығын өзгерсе өткен есеп өзгермейді, қайта бастау тарихты сақтайды', () => {
  const start = new Date(2027, 0, 1, 9, 0).getTime();
  const q: any = { start: new Date(start).toISOString() };
  const c: any[] = [{ from: '1970-01-01', amount: 700 }];
  const now = start + 30 * QDAY + 12 * 3600000;
  assert.equal(sum(savings(periods(q, [], now), c)), 21000);
  assert.equal(sum(savings(periods(q, [], now), [...c, { from: '2027-01-21', amount: 1000 }])), 20 * 700 + 10 * 1000);
  const ps = periods(q, [{ id: 'r', quitId: 'x', at: new Date(2027, 2, 31, 9, 0).toISOString(), reason: '' }], new Date(2027, 3, 10, 9, 0).getTime());
  assert.equal(ps.length, 2);
  assert.equal(fullDays(length(ps[0])), 89);
  assert.equal(fullDays(length(ps[1])), 10);
  assert.equal(sum(savings(ps, c)), 99 * 700);
});

import { search, suggest } from '../src/lib/constitution';
import { DEFAULTS as CD } from '../src/lib/types';
test('конституция: іздеу және жағдай бойынша ұсыну', () => {
  const m = (title: string, p: any = {}) => ({ ...CD.material, id: title, title, ...p });
  const docs = [
    m('Как избежать переедания', { type: 'algorithm', when: 'вечером после работы', steps: ['Выпить воды', 'Подождать'], tags: ['голод'] }),
    m('Правило 24 часов', { category: 'money', text: 'Крупную покупку обдумывать сутки' }),
    m('Как восстановить энергию', { type: 'algorithm', tags: ['усталость'] }),
    m('Пауза перед ответом', { spheres: ['emotions'], text: 'Когда я злюсь, молчать 10 минут' }),
    m('Телефон вне спальни', { text: 'Не брать смартфон в кровать' }),
    m('Старое', { status: 'archived', tags: ['деньги'] }),
  ];
  const names = (x: { doc: { title: string } }[]) => x.map((v) => v.doc.title);
  assert.ok(names(search('Переедание', docs)).includes('Как избежать переедания'));
  assert.ok(names(search('Деньги', docs)).includes('Правило 24 часов'));
  assert.deepEqual(names(search('Усталость', docs)), ['Как восстановить энергию']);
  assert.ok(names(search('Злость', docs)).includes('Пауза перед ответом'));
  assert.ok(names(search('Телефон', docs)).includes('Телефон вне спальни'));
  assert.deepEqual(search('космос', docs), []);
  const s = names(suggest('Пришёл домой после работы уставший, хочется много есть', docs));
  assert.ok(s.includes('Как избежать переедания') && s.includes('Как восстановить энергию'));
  assert.ok(!s.includes('Правило 24 часов'));
  assert.deepEqual(names(suggest('Потратил слишком много денег', docs)), ['Правило 24 часов']);
});

test('синхрондау: кешігіп келген нұсқа да сақталады; іздеу теріп жатқанда табады', () => {
  const r = (updatedAt: number, text: string, dirty = false): any => ({ id: 'e', kind: 'entry', data: { date: '2027-01-01', text, fields: {} }, deleted: false, updatedAt, dirty });
  assert.equal((mergeRemote(r(10, 'біздікі', true), r(9, 'басқа'), true).conflict!.data as any).text, 'басқа');
  assert.equal(mergeRemote(r(10, 'біздікі', true), r(9, 'басқа'), false).conflict, null);
  const d = [{ ...CD.material, id: '1', title: 'Егер Кола ішіп қойсам?' }];
  for (const q of ['к', 'ко', 'кол', 'КОЛА', 'ішіп', 'ойса']) assert.equal(search(q, d).length, 1, q);
  assert.equal(search('шай', d).length, 0);
});
