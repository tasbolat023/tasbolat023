import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize } from '../src/lib/types';
import { addDays, daysInMonth, iso, todayKZ } from '../src/lib/dates';
import { mergeRemote } from '../src/lib/merge';
import * as store from '../src/lib/store';
import { baseOf, buckets, byId, calStats, dayInfo, forToday, goalProgress, holidays, inPeriod, keyOf, metrics, nextDate, planFact, quadOf, rangeOf, report, toQuad, type Days, type G, type P, type T } from '../src/work/model';
import { addGoal, addProject, addTask, copyTask, moveDay, moveTask, removeTask, restore, saveSet, setMain, setTask, taskICS, toggle } from '../src/work/data';
import type { WDay, WPlan, WSet } from '../src/work/types';

let n = 0;
const at = (d: string, h = 12) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00Z`) - 5 * 3600000;
const task = (p: Partial<T> = {}): T => ({ ...DEFAULTS.wtask, id: 'wtask:' + ++n, title: 'т' + n, created: at('2027-01-01'), ...p });
const done = (d: string, p: Partial<T> = {}) => task({ col: 'done', doneAt: at(d), due: d, ...p });
const goal = (p: Partial<G>): G => ({ ...DEFAULTS.wgoal, id: 'wgoal:' + ++n, ...p });
const proj = (p: Partial<P>): P => ({ ...DEFAULTS.wproj, id: 'wproj:' + ++n, ...p });
const plan = (p: Partial<WPlan> = {}): WPlan => ({ from: '2027-01-01', mode: 'week', days: [0, 1, 2, 3, 4], on: 5, off: 2, start: '09:00', end: '18:00', lunch: 60, ...p });
const set = (...plans: WPlan[]): WSet => ({ plans, notify: false });
const days = (rows: Partial<WDay>[]): Days => new Map(rows.map((r) => [r.date!, { ...DEFAULTS.wday, ...r }]));
const get = (id: string) => store.get<'wtask'>(id)!;

test('2027 жыл: есеп ресми күнтізбемен күн-күн сәйкес (айлар және 247/118)', () => {
  const s = set(plan()), d = days(holidays(2027, s));
  const months = Array.from({ length: 12 }, (_, i) => calStats(iso(2027, i + 1, 1), iso(2027, i + 1, daysInMonth(2027, i + 1)), '2027-06-15', s, d).work);
  assert.deepEqual(months, [18, 20, 18, 22, 18, 22, 21, 22, 22, 20, 22, 22]);
  const y = calStats('2027-01-01', '2027-12-31', '2027-06-15', s, d); assert.deepEqual([y.work, y.off, y.none], [247, 118, 0]);
  assert.equal(y.passedWork + y.leftWork, y.work); assert.equal(y.passedOff + y.leftOff, y.off); assert.equal(y.mins, 247 * 480);
  assert.deepEqual(holidays(2027, s).filter((h) => h.status === 'moved').map((h) => h.date), ['2027-01-04', '2027-03-24', '2027-05-03', '2027-05-10']);
  const six = set(plan({ days: [0, 1, 2, 3, 4, 5] })); assert.deepEqual(holidays(2027, six).filter((h) => h.status === 'moved').map((h) => h.date), ['2027-03-24', '2027-05-10']);
});
test('кесте: баптаусыз болжам жоқ, ауысымдық, кесте ауысқанда өткені өзгермейді', () => {
  assert.equal(baseOf(set(), '2027-01-04'), ''); assert.equal(calStats('2027-01-01', '2027-01-31', '2027-01-10', set(), new Map()).none, 31);
  const c = set(plan({ mode: 'cycle', on: 2, off: 2, from: '2027-01-05' })); assert.deepEqual([4, 5, 6, 7, 8, 9].map((x) => baseOf(c, iso(2027, 1, x))), ['', 'work', 'work', 'off', 'off', 'work']);
  const two = set(plan({ days: [0, 1, 2, 3, 4, 5] }), plan({ from: '2027-02-01' })); assert.equal(baseOf(two, '2027-01-30'), 'work'); assert.equal(baseOf(two, '2027-02-06'), 'off');
  const d = days([{ date: '2027-01-09', status: 'extra', from: '10:00', to: '14:00' }, { date: '2027-01-11', status: 'moved' }]), s = set(plan());
  const x = dayInfo('2027-01-09', s, d); assert.deepEqual([x.works, x.from, x.mins, x.base], [true, '10:00', 180, 'off']); assert.equal(dayInfo('2027-01-11', s, d).works, false);
  assert.equal(dayInfo('2027-01-05', set(plan({ start: '20:00', end: '08:00', lunch: 0 })), new Map()).mins, 720);
});
test('кезең кілттері', () => {
  assert.deepEqual(['week', 'month', 'quarter', 'year'].map((l) => keyOf(l as 'week', '2027-01-15')), ['2027-01-11', '2027-01', '2027-Q1', '2027']);
  assert.deepEqual(rangeOf('quarter', '2027-Q4'), ['2027-10-01', '2027-12-31']); assert.deepEqual(rangeOf('week', '2027-01-11'), ['2027-01-11', '2027-01-17']); assert.equal(rangeOf('month', 'x'), null); assert.equal(rangeOf('bad', '2027-01-01'), null);
  assert.equal(buckets('year', '2027-01-01', '2027-12-31').length, 12); const q = buckets('quarter', '2027-01-01', '2027-03-31'); assert.equal(q[0].from, '2027-01-01'); assert.equal(q.at(-1)!.to, '2027-03-31'); q.slice(1).forEach((b, i) => assert.equal(b.from, addDays(q[i].to, 1)));
  assert.equal(buckets('month', '2027-02-01', '2027-02-28').length, 28); assert.equal(buckets('day', '2027-01-15', '2027-01-15').length, 14);
});
test('бір тапсырма бір рет: мақсат + жоба + төменгі мақсат арқылы қатар тіркелсе де', () => {
  const y = goal({ level: 'year', key: '2027' }), q = goal({ level: 'quarter', key: '2027-Q1', parent: y.id }), m = goal({ level: 'month', key: '2027-01', parent: q.id }), w = goal({ level: 'week', key: '2027-01-11', parent: m.id });
  const p = proj({ goal: q.id }), t1 = done('2027-01-15', { goal: w.id, project: p.id }), t2 = task({ goal: m.id, due: '2027-01-20' }), t3 = task({ project: p.id, col: 'cancel' }), gs = [y, q, m, w], ts = [t1, t2, t3];
  for (const g of [y, q, m]) { const r = goalProgress(g.id, ts, [p], gs); assert.deepEqual([r.done, r.total, r.pct], [1, 2, 50], g.level); }
  assert.equal(goalProgress(w.id, ts, [p], gs).pct, 100);
  const leaf = goal({ level: 'month', key: '2027-02', parent: q.id, done: true }); assert.deepEqual([goalProgress(q.id, ts, [p], [...gs, leaf]).done, goalProgress(q.id, ts, [p], [...gs, leaf]).total], [2, 3]);
  const a = goal({ level: 'year' }), b = goal({ level: 'quarter', parent: a.id }); a.parent = b.id; assert.equal(goalProgress(a.id, [], [], [a, b]).pct, 0, "тұйық байланыс ілініп қалмайды");
  // жылдық статистика: айлардың қосындысы жылға тең
  const map = byId(gs), all = [...ts, task({ goal: m.id }), task(), done('2027-03-02'), done('2027-12-31')];
  const year = inPeriod(all, map, '2027-01-01', '2027-12-31'); assert.equal(new Set(year.map((t) => t.id)).size, year.length); assert.equal(year.length, 5);
  const sum = buckets('year', '2027-01-01', '2027-12-31').reduce((s, b2) => s + inPeriod(all, map, b2.from, b2.to).length, 0); assert.equal(sum, year.length);
});
test('көрсеткіштер мен есеп', () => {
  const today = '2027-01-20', l = [done('2027-01-10', { quality: 4, imp: 'top' }), done('2027-01-12', { due: '2027-01-10' }), task({ due: '2027-01-15', moved: 2 }), task({ due: '2027-01-25', col: 'doing' }), task({ due: '2027-01-26', col: 'cancel' })];
  const m = metrics(l, today); assert.deepEqual(m, { total: 4, done: 2, doing: 1, moved: 1, over: 1, cancel: 1, pct: 50 });
  const r = report(l, new Map(), '2027-01-01', '2027-01-31', today); assert.deepEqual([r.planned, r.plannedDone, r.finished, r.open, r.onTime, r.late, r.pct, r.weighted, r.quality, r.rated, r.created], [4, 2, 2, 2, 1, 1, 50, 60, 4, 1, 5]); assert.equal(r.days, 10);
  assert.equal(metrics([], today).pct, null); assert.equal(report([], new Map(), '2027-01-01', '2027-01-31', today).pct, null);
  const pf = planFact([done('2027-01-13'), done('2027-01-13', { due: '2027-01-30' }), task({ due: '2027-01-14' })], new Map(), '2027-01-11', '2027-01-17'); assert.deepEqual([pf.plan.length, pf.done.length, pf.left.length, pf.extra.length], [2, 1, 1, 1]);
  // түн ортасындағы аяқталу Қазақстан күнімен саналады
  assert.equal(report([task({ col: 'done', due: '2027-01-15', doneAt: Date.parse('2027-01-15T20:00:00Z') })], new Map(), '2027-01-16', '2027-01-16', today).late, 1);
  assert.ok(forToday(task({ due: '2027-01-03' }), today)); assert.ok(!forToday(task({ due: '2027-01-21' }), today)); assert.ok(forToday(task({ start: '2027-01-18', due: '2027-01-30' }), today));
});
test('матрица', () => { const t = task({ imp: 'top', urgent: true }); assert.equal(quadOf(t), 'iu'); assert.deepEqual(toQuad(t, 'in'), { urgent: false, imp: 'top' }); assert.equal(toQuad(t, 'nn').imp, 'normal'); assert.equal(toQuad(task({ imp: 'low' }), 'iu').imp, 'high'); });
test('қайталау күндері', () => {
  const w = (d: string) => baseOf(set(plan()), d) === 'work';
  assert.equal(nextDate('day', '2027-01-01', '2027-01-15', '2027-01-15', w), '2027-01-16'); assert.equal(nextDate('work', '2027-01-15', '2027-01-15', '2027-01-15', w), '2027-01-18');
  assert.equal(nextDate('week', '2027-01-04', '2027-01-11', '2027-01-29', w), '2027-02-01'); assert.equal(nextDate('month', '2027-01-31', '2027-01-31', '2027-01-31', w), '2027-02-28'); assert.equal(nextDate('month', '2027-01-31', '2027-02-28', '2027-02-28', w), '2027-03-31');
  assert.equal(nextDate('year', '2027-01-15', '2027-01-15', '2027-01-15', w), '2028-01-15'); assert.equal(nextDate('day', '2027-01-01', '2027-01-02', '2027-01-20', w), '2027-01-20');
});
test('әрекеттер: қосу, күй, мерзім, жылжу, қайталау, көшіру, негізгі үшеу, себет', () => {
  const t = todayKZ(), a = addTask({ title: ' Есеп ', due: t }); assert.equal(get(a).title, 'Есеп'); assert.equal(get(a).col, 'plan'); assert.equal(get(addTask({ title: 'x' })).col, 'inbox');
  setTask(a, { due: addDays(t, 1) }); assert.equal(get(a).moved, 0, 'құрылған бойда түзету саналмайды'); assert.equal(get(a).first, addDays(t, 1));
  const real = Date.now; Date.now = () => real() + 120_000; setTask(a, { due: addDays(t, 3) }); assert.equal(get(a).moved, 1); assert.equal(get(a).first, addDays(t, 1)); setTask(a, { due: addDays(t, 4) }); assert.equal(get(a).moved, 1, 'бір отырыс бір рет'); Date.now = real;
  setTask(a, { start: addDays(t, 9) }); assert.equal(get(a).due, addDays(t, 9));
  toggle({ ...get(a), id: a }); assert.ok(get(a).doneAt > 0); toggle({ ...get(a), id: a }); assert.equal(get(a).doneAt, 0); assert.ok(Object.values(get(a).log).some((x) => x.includes('Аяқталды')));
  saveSet({ plans: [plan({ from: '2026-01-01' })] });
  const r = addTask({ title: 'Күнделікті', due: t, repeat: 'day', checks: [{ id: '1', text: 'қадам', done: true }] }), all = () => store.list('wtask').filter((x) => x.title === 'Күнделікті') as T[];
  toggle({ ...get(r), id: r }); assert.equal(all().length, 2); const k = all().find((x) => x.id !== r)!; assert.equal(k.due, addDays(t, 1)); assert.equal(k.checks[0].done, false);
  toggle({ ...get(r), id: r }); assert.equal(all().length, 1, 'кері қайтарса келесісі де алынады'); toggle({ ...get(r), id: r }); assert.equal(all().length, 2); setTask(k.id, { col: 'cancel' }); assert.equal(all().length, 3); assert.equal(new Set(all().map((x) => x.due)).size, 3);
  const c = copyTask(a); assert.equal(get(c).title, 'Есеп (көшірме)'); assert.equal(Object.keys(get(c).log).length, 1);
  const four = [1, 2, 3, 4].map((i) => addTask({ title: 'н' + i })); const res = four.map((id) => setMain({ ...get(id), id }, t, store.list('wtask') as T[])); assert.equal(res.filter(Boolean).length, 1); assert.equal(get(four[0]).due, t);
  removeTask(c); assert.equal(get(c), undefined); restore(c); assert.ok(get(c));
  const w = addTask({ title: 'апта', start: '2027-01-11', due: '2027-01-15' }); moveDay(w, '2027-01-11', '2027-01-13'); assert.deepEqual([get(w).start, get(w).due], ['2027-01-13', '2027-01-15']); moveDay(w, '2027-01-15', '2027-01-12'); assert.deepEqual([get(w).start, get(w).due], ['2027-01-12', '2027-01-12']);
  moveTask(four[3], 'doing', 0); moveTask(four[2], 'doing', 1); const order = (store.list('wtask') as T[]).filter((x) => x.col === 'doing').sort((x, y) => x.pos - y.pos).map((x) => x.id); assert.deepEqual(order, [four[3], four[2]]);
  const g = addGoal({ title: 'м', level: 'month', key: '2027-01' }), p = addProject({ title: 'ж', goal: g }); setTask(w, { project: p }); assert.equal(goalProgress(g, store.list('wtask') as T[], store.list('wproj') as P[], store.list('wgoal') as G[]).total, 1);
  const ics = taskICS({ ...get(w), id: w, title: 'А; Б', due: '2027-01-15', time: '10:30' }); assert.match(ics, /DTSTART:20270115T053000Z/); assert.match(ics, /SUMMARY:А\\; Б/); assert.match(ics, /BEGIN:VALARM/);
});
test('сырттан келген дерек пен екі құрылғы', () => {
  const r = normalize({ id: 'wtask:1', kind: 'wtask', updatedAt: 1, data: { title: 'а', due: 'қате', time: '25:00', col: '???', checks: [{ id: 1, text: 'x', done: true }, 5], log: { a: 1, b: 'в' }, remind: '2027-01-01T09:00', later: 7 } })!.data as any;
  assert.deepEqual([r.due, r.time, r.col, r.checks, r.log, r.remind, r.later], ['', '', 'inbox', [{ id: '1', text: 'x', done: true }], { b: 'в' }, '2027-01-01T09:00', 7]);
  assert.equal(normalize({ id: 'wday:x', kind: 'wday', data: { date: 'x' } }), null);
  const s = normalize({ id: 'wset:main', kind: 'wset', data: { plans: [plan(), { from: 'x' }, { from: '2027-02-01', on: 0, off: -1, days: [1, 9] }] } })!.data as any; assert.equal(s.plans.length, 2); assert.deepEqual([s.plans[1].on, s.plans[1].off, s.plans[1].days], [1, 0, [1]]);
  const base = task({ title: 'а' }), rec = (d: object, updatedAt: number, x = {}) => ({ id: 'wtask:z', kind: 'wtask' as const, data: d as any, deleted: false, updatedAt, dirty: false, ...x });
  const m = mergeRemote(rec({ ...base, col: 'done', log: { '1-0': 'а' } }, 5, { dirty: true, base }), rec({ ...base, note: 'телефоннан', log: { '2-0': 'б' } }, 6), true); assert.deepEqual([(m.take!.data as any).col, (m.take!.data as any).note, Object.keys((m.take!.data as any).log).length, m.conflict], ['done', 'телефоннан', 2, null]);
});
