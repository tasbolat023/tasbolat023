import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize, type Kind, type Task } from '../src/lib/types';
import { before, buckets, classify, collectActs, effectOf, findings, goalRow, groupsOf, hm, keyOf, moveSpan, phases, points, pointsOf, ratio, readEff, saving, spanOf, summary, trend, valueOf, weightOf, type Source, type Extra } from '../src/effect/model';
import { mergeRemote } from '../src/lib/merge';
import { todayKZ } from '../src/lib/dates';

let n = 0; const T = '2027-02-10';
const task = (p: Partial<Task>) => ({ ...DEFAULTS.task, id: 'task:' + ++n, title: 'Іс', due: T, done: true, doneAt: p.due ?? T, ...p });
const src = (p: Partial<Source>): Source => ({ tasks: [], acts: [], goals: [], money: [], sessions: [], opt: [], meds: [], reads: [], tracks: [], marks: [], weights: {}, ...p });
const act = (p: object) => ({ ...DEFAULTS.act, id: 'act:' + ++n, date: T, title: 'Телефон', ...p });
const none: Extra = { days: [], rows: [], procs: [], fails: [], prev: null };
const sum = (tasks: ReturnType<typeof task>[], from = T, to = T, p: Partial<Source> = {}) => summary(collectActs(src({ tasks, ...p })), from, to, T);

test('формулалар: үнем теріс бола алады, нөлге бөлінбейді', () => {
  assert.equal(saving(60, 45), 25); assert.equal(saving(60, 90), -50); assert.equal(saving(0, 30), null); assert.equal(ratio(3, 0), null); assert.equal(ratio(0, 5), 0);
  assert.equal(valueOf(null, null), null); assert.equal(valueOf(4, null), 4); assert.equal(valueOf(5, 2), 3.5);
  assert.equal(pointsOf(5, 5), 5); assert.equal(pointsOf(5, 1), 0); assert.equal(pointsOf(null, 5), null); assert.equal(points(48.2, 35.1), 13); assert.equal(points(48, null), null);
  assert.equal(hm(135), '2 сағ 15 мин'); assert.equal(hm(119.7), '2 сағ'); assert.equal(hm(-30), '−30 мин');
});
test('қате не белгісіз баға нөл болмайды', () => {
  const e = readEff({ w: 0, q: 9, n: '4', e: 2.5, easy: 'x', pay: [1, 'a'] }); assert.deepEqual([e.w, e.q, e.n, e.e, e.easy, e.pay], [null, null, null, null, '', ['a']]); assert.equal(readEff(undefined).q, null);
  assert.deepEqual([weightOf(null, 'do'), weightOf(null, 'plan'), weightOf(null, 'drop'), weightOf(2, 'do'), weightOf(null), weightOf(null, '', true)], [5, 4, 1, 2, null, 4]);
});
test('сынып: нәтижеге қарайды, оңайырақ жолы не 1,5 есе уақыт бір саты төмендетеді', () => {
  const c = (value: number | null, easy = '', plan: number | null = null, mins: number | null = null) => classify({ value, easy, plan, mins })?.cls;
  assert.deepEqual([c(null), c(5), c(4), c(3.5), c(2), c(1.5), c(1)], [undefined, 'high', 'high', 'mid', 'low', 'none', 'none']);
  assert.deepEqual([c(5, 'auto'), c(5, 'no'), c(5, '', 60, 90), c(5, '', 60, 89), c(5, 'auto', 60, 120), c(2, 'stop'), c(1, 'stop')], ['mid', 'high', 'mid', 'high', 'mid', 'low', 'none'], 'екі себеп болса да бір саты');
  assert.equal(c(5, '', 60, 10), 'high', 'тез біткені бағаны көтермейді');
});
test('кезең жиынтығы қолмен саналғанмен бірдей', () => {
  const s = sum([task({ minutes: 60, spent: 90, eff: { w: 5, q: 4 } }), task({ minutes: 30, spent: 30, eff: { w: 2, q: 5 } }), task({ spent: 60, eff: { w: 4, q: 2 } }), task({ minutes: 45 }), task({ done: false, doneAt: '', minutes: 20 }), task({ done: false, doneAt: '', due: '2027-02-09' })], '2027-02-08', T);
  assert.deepEqual([s.planned, s.actual, s.pairs, s.pairPlan, s.pairFact, Math.round(s.saving! * 10) / 10], [155, 180, 2, 90, 120, -33.3]);
  assert.deepEqual([s.impMins, s.secMins, Math.round(s.impPct!)], [150, 30, 83]); assert.deepEqual([s.ratedMins, s.usefulMins, s.usefulPct], [180, 90, 50]);
  assert.equal(s.untimed, 1); assert.equal(s.results, 2); assert.equal(s.doneImp, 2); assert.deepEqual([s.due, s.dueDone, s.fulfil], [5, 4, 80], 'бүгінгі бітпеген іс саналмайды, кешегісі саналады');
  const e = sum([]); assert.deepEqual([e.actual, e.planned, e.saving, e.impPct, e.usefulPct, e.fulfil, e.cover], [null, null, null, null, null, null, null]);
  const u = sum([task({ spent: 60 })]); assert.deepEqual([u.actual, u.impPct, u.usefulPct], [60, null, null], 'бағаланбаған уақыт маңызды емес деп саналмайды');
});
test('басқа бөлімнің уақыты өзі келеді, екі рет саналмайды', () => {
  const track = (id: string, title: string) => ({ ...DEFAULTS.track, id, title, unit: 'мин' }), mark = (habit: string, amount: number, status = 'done') => ({ ...DEFAULTS.mark, habit, date: T, status, amount });
  const p: Partial<Source> = { sessions: [{ ...DEFAULTS.session, date: T, status: 'done', minutes: 40 }, { ...DEFAULTS.session, date: T, status: 'progress', minutes: 60 }], opt: [{ ...DEFAULTS.improve, date: T, status: 'done', minutes: 20 }], reads: [{ ...DEFAULTS.bookread, mins: { [T]: 45, '2027-02-01': 30 } }], tracks: [track('track:r', 'Кітап оқу'), track('track:d', 'Дорожка')], marks: [mark('track:r', 30), mark('track:d', 7), { ...mark('track:d', 7, 'fail'), date: '2027-02-09' }], weights: { kaizen: 5 } };
  const l = collectActs(src({ ...p, tasks: [task({ title: 'Кітап оқу', spent: 20, doneAt: T })] })).filter((a) => a.date === T);
  assert.deepEqual(l.map((a) => [a.title, a.src, a.mins]).sort(), [['Kaizen Hour', 'auto', 60], ['Дорожка', 'auto', 7], ['Кітап оқу', 'auto', 25], ['Кітап оқу', 'task', 20]]); assert.equal(l.find((a) => a.from === 'kaizen')!.w, 5);
  const blank = collectActs(src({ tracks: [track('track:d', 'Дорожка 7 мин')], marks: [mark('track:d', 0)] })); assert.equal(blank.length, 0, 'саны жазылмаған әдетке уақыт ойдан қойылмайды');
});
test('шығын Қаржыдан алынады, жойылған операция саналмайды', () => {
  const money = [{ ...DEFAULTS.money, id: 'money:1', date: T, amount: 1500.5 }, { ...DEFAULTS.money, id: 'money:2', date: T, amount: 2000, type: 'income' as const }];
  const [a, b] = collectActs(src({ money, tasks: [task({ eff: { pay: ['money:1', 'money:2', 'money:gone'] } }), task({ eff: { pay: ['money:gone'] } })] })); assert.equal(a.cost, 1500.5); assert.equal(b.cost, null);
});
test('кезеңдер: апта, ай, тоқсан, жыл, еркін; аяқталмағаны дәл сонша күнмен салыстырылады', () => {
  assert.deepEqual([spanOf('w', T), spanOf('q', T), spanOf('y', T)].map((s) => [s.from, s.to]), [['2027-02-08', '2027-02-14'], ['2027-01-01', '2027-03-31'], ['2027-01-01', '2027-12-31']]);
  assert.deepEqual(before(spanOf('m', T), T), { from: '2027-01-01', to: '2027-01-10', partial: true }); assert.deepEqual(before(spanOf('m', '2027-03-31'), '2027-03-31'), { from: '2027-02-01', to: '2027-02-28', partial: false });
  assert.equal(moveSpan(spanOf('d', '2027-03-01'), -1).from, '2027-02-28'); assert.deepEqual(moveSpan(spanOf('c', '2027-02-01', '2027-02-10'), -1), { unit: 'c', from: '2027-01-22', to: '2027-01-31' });
  for (const s of [spanOf('d', T), spanOf('w', T), spanOf('m', T), spanOf('q', T), spanOf('y', T), spanOf('c', '2026-11-03', T)]) { const b = buckets(s); for (let i = 1; i < b.length; i++) assert.equal(Date.parse(b[i].from) - Date.parse(b[i - 1].to), 86400000, 'күн жоғалмайды'); assert.equal(b[b.length - 1].to, s.to); }
  assert.deepEqual([buckets(spanOf('w', T)).length, buckets(spanOf('y', T)).length], [7, 12]);
  assert.equal(todayKZ(Date.parse('2027-02-09T19:00:00Z')), T); assert.equal(todayKZ(Date.parse('2027-02-09T18:59:00Z')), '2027-02-09');
});
test('жылдың бөліктері жылдың өзіне тең', () => {
  const tasks = Array.from({ length: 400 }, (_, i) => { const d = new Date(Date.UTC(2027, 0, 1) + (i % 365) * 86400000).toISOString().slice(0, 10); return task({ due: d, doneAt: d, spent: 10 + (i % 7), minutes: 15, eff: { w: 1 + (i % 5), q: 1 + (i % 4) } }); });
  const all = collectActs(src({ tasks })), y = spanOf('y', T), whole = summary(all, y.from, y.to, '2027-12-31');
  for (const unit of ['m', 'q'] as const) { let a = 0, u = 0; for (let m = 1; m <= 12; m += unit === 'm' ? 1 : 3) { const s = spanOf(unit, `2027-${String(m).padStart(2, '0')}-01`), x = summary(all, s.from, s.to, '2027-12-31'); a += x.actual!; u += x.usefulMins; } assert.deepEqual([a, u], [whole.actual, whole.usefulMins]); }
  const t = trend(all, y, '2027-12-31'); assert.equal(t.rows.reduce((a, r) => a + r.sum.actual!, 0), whole.actual); assert.ok(t.best!.sum.usefulPct! > t.worst!.sum.usefulPct!);
});
test('бірдей әрекет атауы бойынша жиналады; ресурс бөлек есептеледі', () => {
  assert.equal(keyOf('Speaking · 15 мин'), keyOf('speaking')); assert.equal(keyOf('30 мин'), '30 мин');
  const [g] = groupsOf(collectActs(src({ tasks: [task({ title: 'Есеп', spent: 60, minutes: 30, eff: { w: 4, q: 5, e: 4 } }), task({ title: 'есеп ', spent: 30, minutes: 30, eff: { w: 4, q: 3 } }), task({ title: 'Есеп', eff: { w: 4, q: 5 } })] })));
  assert.deepEqual([g.n, g.mins, g.rated, g.perHour, g.perCash, g.energy, g.over], [3, 90, 3, 4, null, 4, 1.5], '(4 + 2) ұпай ÷ 1,5 сағат');
});
test('мақсат: жоспарлы прогресс, орнында тұрғаны, дерек жоғы', () => {
  const g = { ...DEFAULTS.goal, id: 'goal:1', title: 'Ағылшын', year: 2027, deadline: '2027-12-31' }, kid = { ...g, id: 'goal:2', level: 'month' as const, month: 1, parentId: 'goal:1', deadline: '2027-01-31' };
  const run = (tasks: ReturnType<typeof task>[], today = T) => goalRow(g, [g, kid], tasks, collectActs(src({ goals: [g, kid], tasks })), today);
  assert.equal(run([]).state, 'none'); assert.equal(run([task({ goalId: 'goal:2', due: '2027-01-05', doneAt: '2027-01-05', spent: 120 })]).state, 'stuck');
  const m = run([task({ goalId: 'goal:2', due: '2027-02-09', doneAt: '2027-02-09', spent: 120 }), task({ goalId: 'goal:1', due: T, done: false, doneAt: '' })]); assert.deepEqual([m.state, m.mins, m.actions, m.weeks, m.active], ['moving', 120, 1, 4, 1]); assert.equal(Math.round(m.expected!), 11); assert.ok(m.rate! > 0);
  const d1 = run([], '2027-01-01'); assert.deepEqual([d1.expected, d1.rate], [0, null], 'бірінші күні нөлге бөлінбейді'); assert.equal(run([], '2026-12-30').state, 'ahead'); assert.equal(run([], '2026-12-30').expected, null);
});
test('процесс: өзгеріске дейінгі және кейінгі өлшем сақталады, аз болса қорытынды жоқ', () => {
  const p = { ...DEFAULTS.proc, title: 'Таң', mins: { '2027-02-01': 60, '2027-02-02': 50, '2027-02-03': 70 } as Record<string, number>, qual: {}, changes: {} as Record<string, string> };
  assert.equal(effectOf(p).ready, false); p.changes = { '2027-02-04': 'Киімді кешке дайындау' }; p.mins = { ...p.mins, '2027-02-04': 40, '2027-02-05': 50 }; assert.equal(effectOf(p).ready, false);
  p.mins = { ...p.mins, '2027-02-06': 45 }; const e = effectOf(p); assert.ok(e.ready && e.was === 60 && e.now === 45 && e.save === 25 && e.q === null); assert.deepEqual(phases(p).map((x) => [x.from, x.n]), [['', 3], ['2027-02-04', 3]]);
});
test('ұсыныс дерек жеткенде ғана шығады және бес бөлігі толық', () => {
  const few = sum([task({ spent: 30, eff: { w: 1, q: 1 } })]), f0 = findings(few, none); assert.deepEqual(f0.list, []); assert.equal(f0.missing.length, 4);
  const many = sum(Array.from({ length: 3 }, () => task({ title: 'Чат', minutes: 20, spent: 40, eff: { w: 1, q: 1 } })).concat(Array.from({ length: 3 }, () => task({ title: 'Жоба', spent: 50, eff: { w: 5, q: 5 } }))), T, T, { acts: Array.from({ length: 3 }, () => act({ mins: 60, eff: { w: 2 } })) });
  const f = findings(many, none), keys = f.list.map((x) => x.key).sort(); assert.deepEqual(keys, ['best:жоба', 'loose', 'minor', 'over:чат', 'useless:чат']); for (const x of f.list) for (const k of ['title', 'data', 'cause', 'tip', 'check'] as const) assert.ok(x[k].length > 5, x.key + k); assert.deepEqual(f.missing, []);
});
test('жаңа жазбалар: тексеру, белгісіз өріс, екі құрылғыны біріктіру', () => {
  const rec = (kind: Kind, data: object, p = {}) => normalize({ id: kind + ':1', kind, data, updatedAt: 1, ...p });
  assert.equal(rec('act', { date: 'x', title: 'a' }), null); assert.equal((rec('act', { date: T, mins: 9999, eff: { w: 3 } })!.data as any).mins, 0); assert.deepEqual((rec('proc', { title: 'a', mins: { [T]: 5, bad: 3, '2027-02-11': -1 }, changes: { [T]: 'x', q: 'y' } })!.data as any).mins, { [T]: 5 });
  assert.deepEqual((rec('task', { title: 'ескі іс', due: T, done: false })!.data as any).eff, {}, 'ескі іс бұзылмайды');
  const base = { ...DEFAULTS.task, title: 'a', eff: {} }, a = rec('task', { ...base, eff: { w: 5 } }, { dirty: true, base, updatedAt: 5 })!, b = rec('task', { ...base, eff: { q: 4 } }, { updatedAt: 6 })!; assert.deepEqual((mergeRemote(a, b, true).take!.data as any).eff, { w: 5, q: 4 }, 'екі құрылғыдағы баға да қалады');
});
