import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize, type Kind } from '../src/lib/types';
import { GAPS, afterRecall, afterThink, checkDate, checks, daily, dueBooks, dueCards, lastRead, nextDate, nextThinkDay, passP, pctRead, proven, queue, readGaps, runsOf, sameBook, setStatus, stats, statusOf, thinkDay, timesRead, todayCard, type B, type C, type R, type T } from '../src/library/model';
import { mergeRemote } from '../src/lib/merge';

let n = 0;
const book = (p: Partial<B> = {}): B => ({ ...DEFAULTS.book, id: 'book:' + ++n, title: 'Кітап ' + n, created: n, ...p });
const read = (p: Partial<R> = {}): R => ({ ...DEFAULTS.bookread, id: 'bookread:' + ++n, book: 'b', created: n, ...p });
const card = (p: Partial<C> = {}): C => ({ ...DEFAULTS.bookcard, id: 'bookcard:' + ++n, book: 'b', date: '2027-01-01', created: n, text: 'ой', ...p });
const think = (p: Partial<T> = {}): T => ({ ...DEFAULTS.bookthink, id: 'bookthink:' + ++n, book: 'b', done: true, created: n, ...p });
const carb = (p: Partial<C> = {}) => card({ type: 'c', status: 'wait', ...p });

test('кітап күйі оқу кезеңдерінен шығады, қайта оқу ескі тарихты өшірмейді', () => {
  assert.equal(statusOf([]), 'plan');
  const a = read({ start: '2027-01-02' }); assert.equal(statusOf([a]), 'reading');
  const done = { ...a, done: true, end: '2027-01-20' }; assert.equal(statusOf([done]), 'done');
  const b = read({ start: '2027-03-01' }), runs = runsOf([b, done, read({ back: true, done: true, start: '2027-02-01', end: '2027-02-01' }), read({ book: 'x' })], 'b');
  assert.deepEqual(runs.map((r) => r.id), [done.id, b.id]); assert.equal(statusOf(runs), 'again'); assert.equal(timesRead(runs), 1); assert.equal(lastRead(runs), '2027-01-20');
  assert.equal(pctRead(book({ pages: 200 }), { ...a, page: 50 }), 25); assert.equal(pctRead(book({ pages: 200 }), { ...a, page: 999 }), 100); assert.equal(pctRead(book(), a), null);
});
test('бірдей кітап екі рет қосылмайды', () => {
  const l = [book({ title: 'Атомдық әдеттер', author: 'Джеймс Клир' })];
  assert.ok(sameBook(l, ' атомдық  әдеттер! ', 'джеймс клир')); assert.ok(sameBook(l, 'Атомдық әдеттер', '')); assert.equal(sameBook(l, 'Атомдық әдеттер', 'Басқа адам'), undefined); assert.equal(sameBook(l, 'Атомдық әдеттер', '', l[0].id), undefined); assert.equal(sameBook([book({ title: '' })], '', ''), undefined);
});
test('ақуыз күйі: күні жазылады, артқа қайтса кейінгі күндер алынады', () => {
  let c = card({ log: { todo: '2027-01-01' } }); const to = (s: string, d: string) => { c = { ...c, ...setStatus(c, s, d) }; };
  to('planned', '2027-01-03'); to('using', '2027-01-05'); to('done', '2027-01-09'); assert.deepEqual(c.log, { todo: '2027-01-01', planned: '2027-01-03', using: '2027-01-05', done: '2027-01-09' });
  to('using', '2027-01-10'); assert.deepEqual(c.log, { todo: '2027-01-01', planned: '2027-01-03', using: '2027-01-10' });
  to('refused', '2027-01-11'); assert.equal(c.log.refused, '2027-01-11'); assert.equal(c.log.using, '2027-01-10'); to('todo', '2027-01-12'); assert.deepEqual(c.log, { todo: '2027-01-12' }); to('todo', '2027-01-20'); assert.equal(c.log.todo, '2027-01-12', 'сол күй қайта таңдалса, күні өзгермейді');
  assert.deepEqual(['all', 'fresh', 'todo', 'done'].map((f) => passP(card({ date: '2027-01-10' }), f, '2027-01-12')), [true, true, true, false]); assert.equal(passP(card({ date: '2027-01-05' }), 'fresh', '2027-01-12'), false); assert.equal(passP(card({ date: '2026-01-01', status: 'new' }), 'fresh', '2027-01-12'), true);
});
test('қайталау: 7, 30, 90, 180, 365, соңғы қайталаған күннен саналады', () => {
  let c = carb(); assert.equal(nextDate(c, GAPS), ''); assert.deepEqual(dueCards([c], GAPS, '2030-01-01'), [], 'ойланылмаған ой қайталауға шықпайды');
  c = { ...c, ...afterThink(c, GAPS, '2027-01-02', 'қорытынды', '') }; assert.deepEqual([c.status, c.seen, c.step], ['fresh', '2027-01-02', 0]);
  const dates: string[] = []; let today = '';
  for (let i = 0; i < 7; i++) { today = nextDate(c, GAPS); dates.push(today); assert.equal(dueCards([c], GAPS, today).length, 1); c = { ...c, ...afterRecall(c, GAPS, today) }; assert.equal(dueCards([c], GAPS, today).length, 0); }
  assert.deepEqual(dates, ['2027-01-09', '2027-02-08', '2027-05-09', '2027-11-05', '2028-11-04', '2029-11-04', '2030-11-04']);
  const late = { ...carb(), seen: '2028-02-28', step: 0 }; assert.equal(nextDate(late, [1]), '2028-02-29'); assert.equal(nextDate({ ...late, ...afterRecall(late, GAPS, '2028-05-01') }, GAPS), '2028-05-31');
});
test('аралықтар бапталады, қате мән бастапқыға қайтады; бұрынғы карточканың күні де жаңарады', () => {
  assert.deepEqual(readGaps({ gaps: '3, 10;20' }), [3, 10, 20]); assert.deepEqual(readGaps({ gaps: 'жоқ' }), GAPS); assert.deepEqual(readGaps({ gaps: '0,99999' }), GAPS);
  const c = carb({ seen: '2027-01-02', step: 4 }); assert.equal(nextDate(c, [3, 10]), '2027-01-12');
});
test('ойлану: қолмен қойылған күн басым; мерзімінен бұрынғы ойлану кестені бұзбайды', () => {
  const c = carb({ seen: '2027-01-02', step: 1, status: 'thought' });
  const early = afterThink(c, GAPS, '2027-01-10', '', ''); assert.equal(early.seen, undefined); assert.equal(early.status, 'thought');
  const due = afterThink(c, GAPS, '2027-02-01', '', ''); assert.deepEqual([due.seen, due.step], ['2027-02-01', 2]);
  const back = { ...c, ...afterThink(c, GAPS, '2027-01-10', 'x', '2027-01-15') }; assert.equal(back.status, 'return'); assert.equal(nextDate(back, GAPS), '2027-01-15');
});
test('бүгінгі бір ой: таңдалғаны, күні келгені, ең ескісі; күні болашақтағысы шықпайды', () => {
  const a = carb({ date: '2027-01-03' }), b = carb({ date: '2027-01-01' }), later = carb({ date: '2026-12-01', again: '2027-02-01' }), now = carb({ date: '2027-01-04', again: '2027-01-05' }), l = [a, b, later, now, card()];
  assert.deepEqual(queue(l, '2027-01-05').map((x) => x.id), [now.id, b.id, a.id]); assert.equal(todayCard(l, { pick: a.id, pickDate: '2027-01-05' }, '2027-01-05')!.id, a.id); assert.equal(todayCard(l, { pick: a.id, pickDate: '2027-01-04' }, '2027-01-05')!.id, now.id); assert.equal(todayCard([card()], { pick: '', pickDate: '' }, '2027-01-05'), undefined);
  assert.equal(thinkDay({ days: [5] }, '2027-01-02'), true); assert.equal(nextThinkDay({ days: [5] }, '2027-01-02'), '2027-01-09'); assert.equal(thinkDay({ days: [] }, '2027-01-04'), true);
});
test('статистика қолмен саналғанмен бірдей', () => {
  const b1 = book({ id: 'b1' }), b2 = book({ id: 'b2', again: '2027-01-10' }), b3 = book({ id: 'b3' });
  const reads = [read({ book: 'b1', start: '2026-12-20', mins: { '2026-12-31': 50, '2027-01-02': 30, '2027-01-31': 20, '2027-02-01': 99 } }), read({ book: 'b2', start: '2026-01-01', end: '2026-02-01', done: true }), read({ book: 'b2', format: 'audio', start: '2027-01-03', end: '2027-01-09', done: true, mins: { '2027-01-04': 40 } }), read({ book: 'b2', back: true, done: true, start: '2027-01-12', end: '2027-01-12' }), read({ book: 'b3', done: true }), read({ book: 'жоқ', start: '2027-01-01', mins: { '2027-01-01': 500 } })];
  const cards = [card({ status: 'done', log: { planned: '2026-12-30', using: '2027-01-02', done: '2027-01-20' } }), card({ status: 'using', log: { planned: '2027-01-02', using: '2027-01-02' } }), card({ date: '2026-12-01', status: 'refused', log: { refused: '2027-01-31' } }), card(), carb({ id: 'k1', seen: '2027-01-02' }), carb({ date: '2026-12-01' })];
  const thinks = [think({ card: 'k1', date: '2027-01-02', secs: 600, text: 'а' }), think({ card: 'k1', date: '2027-01-09', secs: 120, kind: 'recall' }), think({ card: 'k1', date: '2027-01-16', secs: 60, kind: 'recall', text: 'ә' }), think({ card: 'k1', date: '2027-01-16', kind: 'note', text: 'б' }), think({ card: 'k1', date: '2027-01-17', done: false, secs: 999 }), think({ card: 'k1', date: '2027-02-01', secs: 999 })];
  const s = stats([b1, b2, b3], reads, cards, thinks, '2027-01-01', '2027-01-31', '2027-03-01');
  assert.deepEqual(s.books, { active: 2, reading: 1, done: 1, again: 1, back: 1, minutes: 90, audio: 40 }); assert.deepEqual(s.protein, { saved: 3, planned: 1, using: 2, done: 1, refused: 1 }); assert.deepEqual(s.carb, { saved: 1, sessions: 1, minutes: 13, conclusions: 3, recalled: 1 }); assert.deepEqual(s.life, { total: 4, used: 1, unproven: 1, waiting: 1, thoughts: 2, thought: 1 });
  const y = [1, 2, 3, 4].map((q) => stats([b1, b2, b3], reads, cards, thinks, `2027-${String(q * 3 - 2).padStart(2, '0')}-01`, `2027-${String(q * 3).padStart(2, '0')}-${q === 1 || q === 4 ? 31 : 30}`, '2027-12-31').books.minutes).reduce((a, b) => a + b); assert.equal(y, stats([b1, b2, b3], reads, cards, thinks, '2027-01-01', '2027-12-31', '2027-12-31').books.minutes);
  assert.deepEqual(dueBooks([b1, b2], reads, '2027-01-10').map((b) => b.id), ['b2']); assert.deepEqual(dueBooks([{ ...b1, again: '2027-01-01' }], reads, '2027-01-10'), [], 'оқылып жатқаны шықпайды');
});
test('normalize: қате күн жазбаны жоймайды; екі құрылғының минуттары бірігеді', () => {
  const r = (kind: Kind, data: object) => normalize({ id: kind + ':1', kind, updatedAt: 1, data })!; const x = r('bookread', { book: 'b', start: '2027-13-01', mins: { '2027-01-01': 20, қате: 5, '2027-01-02': 'x' }, жаңа: 1 }).data as any; assert.deepEqual([x.start, x.mins, x['жаңа']], ['', { '2027-01-01': 20 }, 1]);
  assert.deepEqual((r('bookcard', { links: ['task>task:1', 5], log: { todo: '2027-01-01', done: 'кеше' } }).data as any).log, { todo: '2027-01-01' });
  const base = { ...DEFAULTS.bookread, book: 'b', mins: { '2027-01-01': 10 } }, rec = (data: any, updatedAt: number, dirty: boolean) => ({ id: 'bookread:1', kind: 'bookread' as const, data, deleted: false, updatedAt, dirty, ...(dirty && { base }) });
  const m = mergeRemote(rec({ ...base, mins: { '2027-01-01': 10, '2027-01-02': 15 } }, 5, true), rec({ ...base, mins: { '2027-01-01': 10, '2027-01-03': 30 } }, 6, false), true); assert.deepEqual((m.take!.data as any).mins, { '2027-01-01': 10, '2027-01-02': 15, '2027-01-03': 30 }); assert.equal(m.conflict, null);
});

test('өмірге енді деп тек расталған ақуыз саналады; сұрақ 7 күннен кейін', () => {
  const c = card({ status: 'using', log: { using: '2027-01-05' } }); assert.equal(proven(c), false); assert.equal(checkDate(c), '2027-01-12');
  assert.equal(proven({ ...c, seen: '2027-01-12' }), true); assert.equal(proven({ ...c, actual: 'нәтиже' }), true); assert.equal(proven({ ...c, seen: '2027-01-04' }), false, 'ескі растау жаңа айналымға өтпейді'); assert.equal(checkDate({ ...c, again: '2027-01-19' }), '2027-01-19');
  assert.equal(checkDate(card({ status: 'planned', log: { planned: '2027-01-01' } })), '', 'күнсіз жоспар сұралмайды'); assert.equal(checkDate(card({ status: 'planned', planned: '2027-01-02' })), '2027-01-09'); assert.equal(checkDate(carb({ seen: '2027-01-01' })), '');
  assert.deepEqual(checks([c], '2027-01-11'), []); const l = stats([book()], [], [c, card({ status: 'done' })], [], '2027-01-01', '2027-01-31', '2027-01-20').life; assert.deepEqual([l.used, l.unproven], [1, 1]);
});
test('басты бетте күніне бір карточка', () => {
  const s = { days: [0, 1, 2, 3, 4, 5, 6], dash: '' }, p = card({ status: 'todo' }), c = carb(), use = card({ status: 'using', log: { using: '2027-01-01' } });
  assert.deepEqual(['2027-01-05', '2027-01-06'].map((d) => daily([p, c], [], s, d)!.kind).sort(), ['decide', 'think'], 'кезектеседі'); assert.equal(daily([p, c, use], [], s, '2027-01-08')!.kind, 'check'); assert.equal(daily([p, c, use], [], { ...s, dash: '2027-01-08' }, '2027-01-08'), null);
  assert.equal(daily([p, c], [think({ date: '2027-01-05' })], s, '2027-01-05'), null, 'бүгін ойланған болса, артық сұралмайды'); assert.equal(daily([c], [], { ...s, days: [] }, '2027-01-05')!.kind, 'think'); assert.equal(daily([card({ status: 'todo', date: '2027-01-05' })], [], s, '2027-01-05'), null, 'бүгін қосылғаны бүгін сұралмайды'); assert.equal(daily([{ ...p, again: '2027-01-09' }], [], s, '2027-01-08'), null);
});
