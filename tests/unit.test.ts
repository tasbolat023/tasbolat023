import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/lib/dates';
import { normalize } from '../src/lib/types';
import { mergeRemote } from '../src/lib/merge';
import { progressOf, goalsIn } from '../src/lib/stats';
import { parseBoard, planImport } from '../src/trello/importer';
import { posAt } from '../src/trello/model';
import { toStrategy, toControlBoard } from '../src/trello/sections';
import { detect } from '../src/reflect/themes';
import * as RS from '../src/reflect/stats';
import * as KZ from '../src/kaizen/model';
// @ts-ignore
import { board as trelloBoard } from './trello.fixture.mjs';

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
  // ай 50% → тоқсанның 3 айының біреуі → жылдың 4 тоқсанының біреуі
  assert.deepEqual(goals.map((x) => progressOf(x, goals, tasks)), [4, 17, 50]);
  // бір аптаның толық орындалуы жоғарғыларды 100% етпейді
  const w = [...goals, { ...g('w', 'week', 'm'), deadline: '2027-02-07', status: 'done' as const }];
  assert.deepEqual(w.map((x) => progressOf(x, w, [])), [2, 8, 25, 100]);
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

const apply = (db: Map<string, any>, plan: ReturnType<typeof planImport>) => plan.write.forEach((r) => db.set(r.id, JSON.parse(JSON.stringify(r))));
test('Trello: реті, чек-лист күйі, ештеңе жоғалмайды', () => {
  const b = parseBoard(trelloBoard);
  assert.deepEqual(b.lists.map((l) => l.title), ['Жоспар', 'Орындалуда', 'Бос тізім', 'Ескі']);
  assert.equal(b.cards.length, 4);
  const c = b.cards[0];
  assert.deepEqual(c.checklists.map((x) => x.title), ['Дайындық', 'Екінші чек-лист']);
  assert.deepEqual(c.checklists[0].items.map((i) => [i.text, i.done]), [['бір', true], ['екі', false], ['үш', false]]);
  assert.equal(c.comments[0].text, 'Пікір мәтіні');
  assert.equal(b.stats.uploads, 1);
  assert.ok(b.warnings.some((w) => w.includes('тіркемесінің')));
  assert.throws(() => parseBoard({ cards: [] }));
});
test('Trello: қайта импортта дубликат жоқ, жергілікті өзгеріс сақталады', () => {
  const db = new Map<string, any>(), get = (id: string) => db.get(id);
  const first = planImport([parseBoard(trelloBoard)], get, 0);
  assert.equal(first.added, 9);
  apply(db, first);
  // сақтық көшірмеден өткен жазба да «өзгермеген» болып танылуы керек
  for (const [k, v] of db) db.set(k, normalize(v));
  const again = planImport([parseBoard(trelloBoard)], get, 1e6);
  assert.deepEqual([again.added, again.updated, again.same, again.write.length], [0, 0, 9, 0]);

  const next = JSON.parse(JSON.stringify(trelloBoard));
  next.cards[0].name = 'Trello-да өзгерді'; next.cards[1].name = 'Бұл да өзгерді'; next.cards[2].name = 'Өшірілген';
  const [a, b2, c] = parseBoard(next).cards;
  db.get(b2.id).data.title = 'Қосымшада өзгерді';
  db.get(c.id).deleted = true;
  const p = planImport([parseBoard(next)], get, 0);
  assert.deepEqual([p.updated, p.kept, p.deleted], [1, 1, 1]);
  assert.deepEqual(p.write.map((r) => r.id), [a.id]);
});
test('Trello: орын есептеу', () => {
  const l = [{ pos: 10 }, { pos: 20 }];
  assert.ok(posAt(l, 0)! < 10); assert.equal(posAt(l, 1), 15); assert.ok(posAt(l, 2)! > 20);
  assert.equal(posAt([{ pos: 1 }, { pos: 1 }], 1), null);
});
test('Trello: Стратегия мен Доска контроляға көшіру', () => {
  const b = parseBoard(trelloBoard), db = new Map<string, any>(), get = (id: string) => db.get(id);
  const s = toStrategy(b.lists, b.cards, get);
  assert.deepEqual(s.map((w: any) => [w.data.title, w.data.items.length]), [['Жоспар', 2], ['Орындалуда', 0], ['Бос тізім', 0]]);
  assert.match((s[0] as any).data.items[1].text, /☑ бір\n☐ екі/);
  assert.equal(toControlBoard(b.title, b.lists, b.cards, get).length, 0); // ереже не алгоритм жоқ тізімдер өтпейді
  b.lists[0].title = 'Правила';
  const c = toControlBoard(b.title, b.lists, b.cards, get);
  assert.equal(c.filter((w) => w.kind === 'material').length, 2);
  assert.ok(c.every((w) => normalize({ ...w, updatedAt: 1 })));
  [...s, ...c].forEach((w) => db.set(w.id, { data: w.data, deleted: false }));
  assert.equal(toStrategy(b.lists, b.cards, get).length, 0);
  assert.equal(toControlBoard(b.title, b.lists, b.cards, get).length, 0);
});

test('қайта импорт: қосымшада өзгертілген карточканың бос чек-листі толады, өзгерісі сақталады', () => {
  const raw = (cls: any[]) => ({ id: 'b1', name: 'Тақта', lists: [{ id: 'l1', name: 'Система' }], cards: [{ id: 'c1', idList: 'l1', name: 'Ереже', start: '2026-09-30T05:00:00.000Z' }], checklists: cls });
  const first = planImport([parseBoard(raw([]))], () => undefined, 0).write;
  const db = new Map(first.map((r) => [r.id, r]));
  const card = first.find((r) => r.kind === 'tcard')!;
  db.set(card.id, { ...card, data: { ...(card.data as any), title: 'Өзгертілген атау' } });
  const plan = planImport([parseBoard(raw([{ id: 'k', idCard: 'c1', name: 'Не істеу керек?', checkItems: [{ id: 'i', name: 'тармақ' }] }]))], (id) => db.get(id), 0);
  const next = plan.write.find((r) => r.id === card.id)!.data as any;
  assert.equal(next.title, 'Өзгертілген атау');
  assert.equal(next.checklists[0].items[0].text, 'тармақ');
});

test('рефлексия: мағынасы жақын жазбалар бір тақырыпқа түседі', () => {
  const has = (t: string, topic: string) => detect(t).some((f) => f.topic === topic);
  for (const t of ['Бүгін жұмыстағы адамдармен қарым-қатынас энергиямды алды', 'Кейбір адамдармен сөйлескеннен кейін шаршаймын', 'Жұмыстағы қарым-қатынасқа байланысты көңіл күйім түсті']) assert.ok(has(t, 'Қарым-қатынас'), t);
  for (const t of ['Бір шешімді қабылдай алмадым', 'Тағы да шешімді кейінге қалдырдым', 'Бір мәселені ұзақ ойлап, әрекет етпедім']) assert.ok(has(t, 'Шешім қабылдауды кейінге қалдыру'), t);
  assert.ok(has('Мало спал и устал на работе', 'Жұмыс және мансап') && has('Мало спал и устал на работе', 'Энергия'));
  assert.deepEqual(detect('Жай ғана күн өтті'), []);
});
test('рефлексия: статистика', () => {
  const r = (date: string, q1 = 'шаршадым') => ({ date, fields: { q1 }, done: false, doneAt: '', add: [], drop: [] });
  const days = RS.prepare([r('2027-01-03'), r('2026-12-31'), r('2027-01-01'), r('2027-01-02', '  ')]);
  assert.equal(days.length, 3);
  assert.equal(RS.streak(days, '2027-01-03'), 1);
  assert.equal(RS.streak(days, '2027-01-04'), 1);
  assert.equal(RS.longest(days), 2);
  assert.deepEqual(RS.range('week', '2027-01-01'), ['2026-12-28', '2027-01-03']);
  assert.deepEqual(RS.periodStats(days, '2026-12-28', '2027-01-03', '2027-01-03'), { has: 3, total: 7, elapsed: 7, done: 0, pct: 43 });
  assert.equal(RS.topicsOf({ ...r('2027-01-01'), drop: ['Энергия'], add: ['Менің тақырыбым'] }).map((t) => t.topic).join(), 'Менің тақырыбым');
  assert.ok(normalize({ id: 'reflect:2027-01-01', kind: 'reflect', data: { date: '2027-01-01', fields: { q1: 'x' }, add: ['а'] }, updatedAt: 1 }));
});

test('рефлексия календары: кезең есебі', () => {
  const n = (a: string, b: string, today = '2029-01-01', days: { date: string; done?: boolean }[] = []) => RS.periodStats(days, a, b, today);
  assert.equal(n('2028-02-01', '2028-02-29').total, 29);
  assert.deepEqual(RS.range('month', '2027-02-10'), ['2027-02-01', '2027-02-28']);
  assert.deepEqual([1, 4, 7, 10].map((m) => n(...RS.range('quarter', `2027-${String(m).padStart(2, '0')}-01`)).total), [90, 91, 92, 92]);
  assert.equal(n('2028-01-01', '2028-12-31').total, 366);
  // бүгін жазылмаса есепке кірмейді, жазылса кіреді; болашақ кірмейді
  assert.equal(n('2027-01-01', '2027-01-31', '2027-01-11').elapsed, 10);
  assert.deepEqual(n('2027-01-01', '2027-01-31', '2027-01-11', [{ date: '2027-01-11', done: true }]), { has: 1, total: 31, elapsed: 11, done: 1, pct: 9 });
  assert.equal(n('2027-03-01', '2027-03-31', '2027-01-11').elapsed, 0);
});

test('kaizen: пайыз, қайталану', () => {
  const s = Array.from({ length: 24 }, (_, i) => ({ id: 's' + i, date: `2027-04-${String(i + 1).padStart(2, '0')}`, status: 'done' as const, minutes: 60, step: 4, fields: {} }));
  const r = KZ.sessionStats(s, '2027-04-01', '2027-04-30', '2027-05-10');
  assert.deepEqual([r.planned, r.done, r.missed, r.pct, r.minutes, r.avg], [30, 24, 6, 80, 1440, 60]);
  assert.equal(KZ.sessionStats(s, '2027-04-01', '2027-04-30', '2027-04-24').planned, 24);
  assert.ok(KZ.similar('Жұмыстан кейін артық тамақ жеймін', 'Жұмыстан кейін тағы артық тамақ жедім'));
  assert.ok(!KZ.similar('Жұмыстан кейін артық тамақ жеймін', 'Таңертең кеш тұрамын'));
  assert.ok(normalize({ id: 'problem:1', kind: 'problem', data: { date: '2027-01-01', title: 'x' }, updatedAt: 1 }));
});

test('ескі нұсқа білмейтін өрісті өшірмейді', () => {
  const r = normalize({ id: 'problem:1', kind: 'problem', data: { date: '2027-01-01', title: 'а', keler: 'жаңа өріс', nest: { a: 1 } }, updatedAt: 1 })!;
  assert.equal((r.data as any).keler, 'жаңа өріс'); assert.deepEqual((r.data as any).nest, { a: 1 });
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(r)))!.data, r.data);
});
test('азайту мақсаты: 95 → 80', () => {
  const g = (o: any) => ({ level: 'year', status: 'todo', progress: 0, year: 2027, quarter: 1, month: 1, target: 80, id: 'g', ...o }) as any;
  assert.equal(progressOf(g({ from: 95, current: 95 }), [], []), 0);
  assert.equal(progressOf(g({ from: 95, current: 89 }), [], []), 40);
  assert.equal(progressOf(g({ from: 95, current: 79 }), [], []), 100);
  assert.equal(progressOf(g({ from: 95, current: 0 }), [], []), 0);
  assert.equal(progressOf(g({ current: 40 }), [], []), 50);
});
