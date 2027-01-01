import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATS, DIAG, KEY, MEDS, PLAN, WEEKS } from '../src/self/content';
import { active, actsOf, isLite, mainOf, addLines, advance, analyse, claudeText, dayText, lifeSelf, nextDay, numbers, personal, rowsOf, similar, runOn, scenes, seconds, spentMin, suggest, tasksOf, weekSpan, type Data } from '../src/self/model';
import { normalize } from '../src/lib/types';
const run = (id: string, start: string, end = '', x = {}) => ({ id, start, end, fields: {}, me: {}, links: {}, ...x });
const day = (n: number, fields = {}, doneAt = '') => ({ run: 'r', n, date: '2027-01-0' + Math.min(9, n), doneAt, fields });
const log = (id: string, date: string, time: string, x: any = {}) => ({ id, run: 'r', date, time, emotion: '', power: 0, took: '', fields: {}, ...x });
const base = (x: Partial<Data> = {}): Data => ({ run: run('r', '2027-01-01') as any, days: new Map(), patterns: [], logs: [], sess: [], checks: [], meals: [], habits: [], today: '2027-01-10', ...x });
test('мазмұн: 4 апта, 28 бөлек күн, 4 санат, қайталанбайтын медитация', () => {
  assert.equal(WEEKS.length, 4); assert.equal(DIAG.length, 10); assert.deepEqual(PLAN.map((p) => p.n), Array.from({ length: 28 }, (_, i) => i + 1));
  for (const k of ['title', 'aim', 'text', 'result', 'practice', 'act'] as const) assert.equal(new Set(PLAN.map((p) => p[k])).size, 28, k);
  for (const p of PLAN) { assert.ok(p.qs.length || p.blocks?.some((b) => b.kind !== 'recall'), String(p.n)); assert.equal(new Set(p.qs.map((q) => q[0])).size, p.qs.length); assert.ok(MEDS.some((m) => m.id === p.med)); }
  const all = MEDS.flatMap((m) => m.parts.map((x) => x[1])); assert.equal(new Set(all).size, all.length); CATS.forEach((_, i) => assert.ok(MEDS.filter((m) => m.cat === i).length >= 2)); for (const m of MEDS) { assert.ok(m.parts.length >= 7 && m.after.length >= 2, m.id); assert.ok(m.parts.reduce((a, x) => a + x[1].length, 0) > 600, m.id); }
  assert.doesNotMatch(JSON.stringify([PLAN, MEDS]), /квант|вибрац|магнит|материализ/i);
});
test('айналым, күн және тапсырма', () => {
  const l = [run('a', '2027-01-01', '2027-01-10'), run('b', '2027-01-10')] as any; assert.equal(active(l)!.id, 'b'); assert.equal(runOn(l, '2027-01-05')!.id, 'a'); assert.equal(runOn(l, '2026-01-05'), undefined);
  const q = Object.fromEntries(PLAN[0].qs.map(([k]) => [k, 'x'])), d = base({ days: new Map([[1, day(1, q, '2027-01-01T20:00:00Z')], [2, day(2, { a: 'x' })]]) }); assert.equal(nextDay(d.days), 2);
  assert.deepEqual(tasksOf(1, d).map((t) => t.done), [true, false, false, false]); assert.equal(tasksOf(2, d)[0].part, '1/5'); assert.equal(numbers(d).tasks, 1); assert.equal(numbers(d).tasksAll, 112);
  assert.equal(weekSpan(base({ days: new Map([[7, day(7, {}, '2027-01-08T20:00:00Z')]]) }), 2)[0], '2027-01-10', 'Қазақстан уақытымен 9-ы аяқталды');
  assert.deepEqual(rowsOf('bel', { 'bel.0.old': 'а', 'bel.2.new': 'б', 'bel.1.old': ' ' }), [{ old: 'а' }, { new: 'б' }]); assert.match(dayText(11, day(11, { 'three.1.s': 'жиналыс' })), /Күндіз\. Жағдай: жиналыс/);
});
test('талдаушы: тек жазбадан, аз деректен қорытынды шықпайды', () => {
  const e = analyse(base()); assert.equal(e.enough, false); assert.deepEqual([e.found, e.conflicts, e.advice], [[], [], []]); assert.ok(e.ask.length >= 2);
  const logs = [log('1', '2027-01-08', '21:00', { emotion: 'Шаршау', power: 6, took: 'old', fields: { auto: 'телефонға үңілдім' } }), log('2', '2027-01-09', '22:30', { emotion: 'Шаршау', power: 7, took: 'old', fields: { auto: 'Телефонға үңілдім' } }), log('3', '2027-01-09', '21:10', { emotion: 'Ашу', took: 'new', fields: { auto: 'телефонға үңілдім', fresh: 'су іштім' } }), log('4', '2027-01-09', '09:00', { took: 'old', fields: { auto: 'айқайладым' } }), log('5', '2027-01-09', '10:00')] as any;
  const s = scenes(logs); assert.equal(s.length, 1); assert.deepEqual([s[0].count, s[0].fresh, s[0].emotion, s[0].slot], [3, 1, 'Шаршау', 'кешке']);
  const d = base({ logs, run: run('r', '2027-01-01', '', { me: { stop: 'телефонға үңілу' }, links: { Тәртіпті: 't' } }) as any, habits: [{ id: 't', title: 'Ерте тұру', done: ['2027-01-02'] }], checks: [{ run: 'r', date: '2027-01-09', was: 'yes', evening: '' }], days: new Map([1, 2, 3, 4].map((n) => [n, day(n, { act: 'x', ...(n === 1 && { done_act: '1' }) })])) as any }), a = analyse(d);
  assert.ok(a.enough); assert.match(a.found.join(' '), /3 рет қайталанған.*шаршау.*кешке/); assert.match(a.found.join(' '), /орташа күші 6,5\/10/); assert.equal(a.conflicts.filter((x) => /кешке «жаңа мен болдым»/.test(x)).length, 1); assert.match(a.conflicts.join(' '), /4 нақты әрекет жоспарлап, 1/); assert.match(a.conflicts.join(' '), /«Ерте тұру» әдетіне/); assert.match(a.advice.join(' '), /су іштім/);
  const t = claudeText(d); assert.match(t, /Мені мақтама/); assert.match(t, /телефонға үңілдім/); assert.match(t, /Өткен күн: 0\/28/);
  assert.equal(scenes([log('1', '2027-01-08', '21:00', { fields: { auto: 'a бір' } }), log('2', '2027-01-08', '21:00', { fields: { auto: 'мүлде басқа іс' } })] as any).length, 0);
});
test('ұқсас әрекет түбірінен танылады', () => { assert.ok(similar('телефонға үңілу', 'Телефонға үңілдім')); assert.ok(!similar('телефонға үңілу', 'телефонды қойдым')); assert.ok(!similar('ұйқыға кеш жату', 'жұмысқа кеш бару')); assert.ok(!similar('', 'x')); });
test('жеңіл күн: бір сұрақ, аяқталған күн өзгермейді', () => {
  for (const p of PLAN) assert.ok(KEY[p.n] ? p.qs.some(([k]) => k === KEY[p.n]) : p.blocks?.some((b) => ['patterns', 'swap', 'rows'].includes(b.kind)), String(p.n));
  const d = base({ run: run('r', '2027-01-01', '', { fields: { lite: '1' } }) as any, days: new Map([[1, day(1, { e: 'x' }, '2027-01-01T20:00:00Z')], [2, day(2, { a: 'x' })], [3, day(3, { lite: '0' })]]) });
  assert.deepEqual([1, 2, 3, 4].map((n) => isLite(n, d)), [false, true, false, true]); assert.deepEqual(tasksOf(2, d).map((t) => t.done), [true, false, false]); assert.equal(tasksOf(1, d).length, 4);
});
test('басты үлгі мен дайын әрекеттер', () => {
  const pat = (id: string, title: string, action = '') => ({ id, run: 'r', title, order: 1, problemId: '', fields: { action } }) as any, L = (id: string, date: string, auto: string, took = 'old') => log(id, date, '10:00', { took, fields: { auto } }) as any;
  const logs = [L('1', '2027-01-02', 'телефонға үңілдім'), L('2', '2027-01-06', 'Телефонға үңілу'), L('3', '2027-01-07', 'телефонға үңілдім', 'new'), L('4', '2027-01-07', 'айқайладым'), L('5', '2027-01-08', 'айқайладым')], patterns = [pat('a', 'Кейінге қалдыру'), pat('b', 'Телефон', 'телефонға үңілу')];
  assert.deepEqual(actsOf(logs, patterns), ['Телефон', 'айқайладым', 'Кейінге қалдыру']); assert.equal(actsOf(logs, patterns, 'a')[0], 'Кейінге қалдыру'); assert.deepEqual(actsOf([], []), []); assert.deepEqual(actsOf([L('9', '2027-01-08', 'x')], [], '', '9'), []);
  const d = base({ logs, patterns, run: run('r', '2027-01-01', '', { fields: { main: 'b', main_at: '2027-01-05' } }) as any }), m = mainOf(d)!; assert.deepEqual([m.day, m.count, m.fresh], [6, 2, 1]); assert.equal(mainOf(base()), undefined);
});
test('жаңа тұлға: өткен жауаптан қайталамай алынады', () => {
  const d = { days: new Map([[10, day(10, { 'drop.0.q': 'Жалқаулық', 'drop.0.new': 'Тәртіп' })], [15, day(15, { c: '1. Тәртіп\n- Сабыр' })]]), patterns: [] } as any; assert.deepEqual(suggest('qualities', d), ['Тәртіп', 'Сабыр']); assert.deepEqual(suggest('stop', d), ['Жалқаулық']); assert.equal(addLines('тәртіп', ['Тәртіп', 'Сабыр']), 'тәртіп\nСабыр');
});
test('медитация: уақыт, мәтін, жеке сөздер', () => {
  for (const m of MEDS) { const s = seconds(m.parts, 10); assert.ok(Math.abs(s.reduce((a, b) => a + b, 0) - 600) <= 6); assert.doesNotMatch(personal(m.parts, base()).map((x) => x[1]).join(' '), /[{}]|undefined/, m.id); }
  const d = base({ patterns: [{ id: 'p', run: 'r', title: 'Кейінге қалдыру', order: 1, problemId: '', fields: { replace: 'бес минут бастаймын' } }] }); assert.match(personal(MEDS.find((m) => m.id === 'pause')!.parts, d).map((x) => x[1]).join(' '), /бес минут бастаймын\./);
  const sec = [60, 120, 60], r = { i: 0, from: 0, spent: 0 }; assert.equal(advance(r, 59000, sec), r); assert.deepEqual(advance(r, 3600000, sec), { i: 3, from: 240000, spent: 240000 }); assert.equal(spentMin(advance(r, 3600000, sec), 3600000, sec), 4); assert.equal(spentMin(r, 20000, sec), 0);
});
test('деректің дұрыстығы және жалпы аналитика', () => {
  const n = (kind: string, data: any) => normalize({ id: kind + ':1', kind, data, updatedAt: 1 }); assert.ok(n('nprog', { start: '2027-01-01' })); assert.deepEqual((n('nprog', { start: '2027-01-01', me: { a: 1, b: 'x' } })!.data as any).me, { b: 'x' }); assert.equal(n('nday', { n: 29 }), null); assert.equal(n('nlog', { date: '2027-01-01', time: '25:00' }), null); assert.equal(n('ncheck', { date: 'x' }), null);
  const l = lifeSelf([day(1, {}, '2026-12-31T20:00:00Z')] as any, [], [], [], '2027-01-01', '2027-01-07'); assert.equal(l.days, 1); assert.equal(lifeSelf([], [], [], [], 'a', 'b').any, false);
});
