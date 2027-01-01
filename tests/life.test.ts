import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, daysIn, delta, kindOf, lifeSpan, minutesIn, pair, prepareLife, shiftSpan, verdict, type LifeData } from '../src/lib/life';
import { prepare } from '../src/reflect/stats';
import { DEFAULTS } from '../src/lib/types';
import { addDays } from '../src/lib/dates';

const base = (): LifeData => ({ money: [], accounts: [], tracks: [], marks: [], sessions: [], opt: [], ideas: [], problems: [], resources: [], algorithms: [], entries: [], fixes: new Map(), workouts: [], goals: [], tasks: [], days: [], reflects: [], summaries: [] });
const track = (id: string, title: string, order = 0) => ({ id, title, order, negative: false, archived: false });
const tx = (id: string, date: string, type: any, amount: number, category = 'Тамақ', p: any = {}) => ({ ...DEFAULTS.money, id, date, type, amount, category, account: 'a', ...p });

test('кезеңдер: бүгін, апта дс–жс, ай, тоқсан, жыл', () => {
  const t = '2026-12-31'; // бейсенбі
  assert.deepEqual(['d', 'w', 'm', 'q', 'y'].map((u: any) => { const s = lifeSpan(u, t); return [s.from, s.to]; }),
    [[t, t], ['2026-12-28', '2027-01-03'], ['2026-12-01', t], ['2026-10-01', t], ['2026-01-01', t]]);
  assert.equal(shiftSpan(lifeSpan('d', '2027-01-01'), -1).from, '2026-12-31');
  assert.deepEqual(pair(lifeSpan('d', t), t).before, ['2026-12-30', '2026-12-30']);
  // аяқталмаған апта: өткен аптаның дс–бс күндерімен
  assert.deepEqual([pair(lifeSpan('w', t), t).now, pair(lifeSpan('w', t), t).before], [['2026-12-28', t], ['2026-12-21', '2026-12-24']]);
  // біткен ай толық айымен; қысқа айдан асып кетпейді
  assert.deepEqual(pair(lifeSpan('m', t), t).before, ['2026-11-01', '2026-11-30']);
  assert.deepEqual(pair(lifeSpan('m', '2027-03-30'), '2027-03-30').before, ['2027-02-01', '2027-02-28']);
  assert.deepEqual(pair(lifeSpan('m', '2026-10-05'), t).before, ['2026-09-01', '2026-09-30']);
});

test('дерек жоқ пен нөл шатаспайды', () => {
  const x = collect(prepareLife(base()), '2026-12-01', '2026-12-31');
  assert.deepEqual([x.money.net, x.money.income, x.money.expense, x.money.deposit, x.habits.pct, x.habits.done, x.kaizen.minutes, x.kaizen.fixes, x.kaizen.problems, x.health.sportDays, x.health.pull, x.health.food, x.growth.enDays, x.growth.enMinutes, x.growth.readDays, x.reflect.days, x.reflect.pct, x.tasks], Array(18).fill(null));
  const d = base(); d.tracks = [track('h', 'Чтение 30 минут в день')]; d.marks = [{ habit: 'h', date: '2026-12-02', status: 'fail' }]; d.money = [tx('1', '2026-12-02', 'expense', 500)];
  const y = collect(prepareLife(d), '2026-12-01', '2026-12-31');
  assert.deepEqual([y.habits.pct, y.habits.done, y.habits.fail, y.growth.readDays, y.growth.readMinutes, y.money.income, y.money.net], [0, 0, 1, 0, null, null, -500]);
  assert.equal(delta(5, null), null); assert.deepEqual(delta(150, 100), { diff: 50, pct: 50 }); assert.deepEqual(delta(-50, -100), { diff: 50, pct: 50 }); assert.deepEqual(delta(3, 0), { diff: 3, pct: null });
});

test('әдет бөлімі атауынан дұрыс танылады', () => {
  const want: Record<string, string | null> = { '7 минут беговая дорожка': 'sport', 'Турник 10 утром': 'sport', '20 приседания': 'sport', '15 отжиманий': 'sport', '10 minutes English 5/5': 'english', 'Чтение 30 минут в день': 'read', 'Кітап оқу': 'read', 'Еда без телефона': 'food', '10 минут домбыра': 'other', '5 минут медитации': null, 'Кайдзен Час': null, 'Победа': null, 'Просмотр целей': null, 'Беседа': null };
  for (const [t, k] of Object.entries(want)) assert.equal(kindOf(t), k, t);
  assert.equal(minutesIn('Чтение 30 минут в день'), 30); assert.equal(minutesIn('10 minutes English 5/5'), 10); assert.equal(minutesIn('Турник 10 утром+ вис 30 сек'), 0);
});

test('барлық модуль: қолмен есептелген сандар', () => {
  const d = base();
  d.accounts = [{ ...DEFAULTS.account, id: 'a', name: 'Карта', balance: 0, balanceDate: '2026-11-01' }, { ...DEFAULTS.account, id: 'dep', name: 'Депозит', kind: 'deposit', balance: 1000, balanceDate: '2026-11-10', balanceAt: 0 }];
  d.money = [tx('1', '2026-12-01', 'income', 1000.1, 'Жалақы'), tx('2', '2026-12-05', 'expense', 200.2, 'Тамақ / Кафе'), tx('3', '2026-12-06', 'expense', 100, 'Тамақ'), tx('4', '2026-12-07', 'expense', 50, 'Көлік'), tx('5', '2026-12-08', 'transfer', 400, '', { toAccount: 'dep' }), tx('6', '2026-11-30', 'expense', 999)];
  d.tracks = [track('s', '7 минут беговая дорожка'), track('e', '10 minutes English')];
  d.marks = [['s', '01', 'done'], ['s', '02', 'done'], ['s', '03', 'skip'], ['e', '01', 'done'], ['e', '02', 'fail']].map(([habit, x, status]) => ({ habit, date: '2026-12-' + x, status }));
  d.workouts = [{ ...DEFAULTS.workout, id: 'w1', date: '2026-12-02', sets: '3,2', band: false }, { ...DEFAULTS.workout, id: 'w2', date: '2026-12-09', sets: '5,5', band: true }];
  d.tasks = [{ ...DEFAULTS.task, id: 't1', title: 'Speaking', skill: 'speaking', minutes: 15, done: true, due: '2026-12-01', doneAt: '2026-12-01' }, { ...DEFAULTS.task, id: 't2', title: 'Іс', done: true, doneAt: '2026-12-03' }, { ...DEFAULTS.task, id: 't3', title: 'Ашық', due: '2026-12-03' }];
  d.sessions = [{ ...DEFAULTS.session, id: 'session:1', date: '2026-12-02', status: 'done', minutes: 60 }, { ...DEFAULTS.session, id: 'session:2', date: '2026-12-03', status: 'progress', minutes: 60 }];
  d.opt = [{ ...DEFAULTS.improve, id: 'improve:1', date: '2026-12-02', status: 'done', minutes: 30, chosen: 'Жаңа тәртіп' }];
  d.problems = [{ ...DEFAULTS.problem, id: 'p1', date: '2026-12-02', title: 'A', solution: 'Шешім А', status: 'solved' }, { ...DEFAULTS.problem, id: 'p2', date: '2026-12-20', title: 'B', solution: 'Шешім Б' }, { ...DEFAULTS.problem, id: 'p3', date: '2026-11-20', title: 'C' }];
  d.resources = [{ ...DEFAULTS.resource, id: 'r', date: '2026-12-02', type: 'insight', title: 'Сабақ' }]; d.fixes = new Map([['2026-12-02', 'x'], ['2026-12-03', ' '], ['2026-11-03', 'x']]);
  const ref = (date: string, fields: any) => ({ ...DEFAULTS.reflect, date, fields, done: true });
  d.reflects = [ref('2026-12-01', { q1: 'Телефонда көп отырдым', q6: 'Сабақ алдым' }), ref('2026-12-02', { q3: 'Телефонда отырдым', q7: 'Жақсы' }), ref('2026-12-04', { fix: 'тек фиксация' })]; d.days = prepare(d.reflects);
  d.summaries = [{ id: 'summary:ref:week:2026-12-07', period: '2026-12-07', text: 'Апта' }, { id: 'summary:ref:month:2026-12-01', period: '2026-12-01', text: 'Ай' }];
  const r = prepareLife(d), x = collect(r, '2026-12-01', '2026-12-31'), n = collect(r, '2026-11-01', '2026-11-30');
  assert.deepEqual([x.money.income, x.money.expense, x.money.net, x.money.deposit, x.money.depositDiff], [1000.1, 350.2, 649.9, 1400, 400]);
  assert.deepEqual(x.money.cats, [['Тамақ', 300.2], ['Көлік', 50]]);
  assert.deepEqual([x.habits.done, x.habits.skip, x.habits.fail, x.habits.pct], [3, 1, 1, 60]);
  assert.deepEqual(x.health.sportList.map((h) => [h.total, h.blank]), [[null, 2]], 'атауындағы 7 минут нәтиже деп алынбайды');
  { const z = { ...d, marks: d.marks.map((m) => (m.habit === 's' && m.date === '2026-12-01' ? { ...m, amount: 30 } : m)) }, q = prepareLife(z); assert.deepEqual(collect(q, '2026-12-01', '2026-12-31').health.sportList.map((h) => [h.total, h.blank, h.unit, h.base]), [[30, 1, 'мин', 7]]); assert.equal(daysIn(q, '2026-12-01', '2026-12-01')[0].habits.find((h) => h.title.startsWith('7'))!.amount, '30 мин'); }
  assert.deepEqual([x.health.sportDays, x.health.workouts, x.health.pull, x.health.pullBand], [3, 2, 3, 5]); // 01, 02, 09
  assert.deepEqual([x.growth.enDays, x.growth.enMinutes], [1, 15]); // бір күн: 10 және 15 минут қосылмайды
  assert.equal(x.tasks, 2);
  assert.deepEqual([x.kaizen.minutes, x.kaizen.sessions, x.kaizen.problems, x.kaizen.solved, x.kaizen.fixes], [90, 1, 2, 1, 1]);
  assert.deepEqual(x.kaizen.decisions.map((y) => y.text).sort(), ['A: Шешім А', 'B: Шешім Б', 'Жаңа тәртіп']); assert.equal(x.kaizen.insights.length, 1);
  assert.deepEqual([x.reflect.days, x.reflect.lessons.length, x.reflect.daily.length, x.reflect.weeks], [2, 1, 1, 1]); assert.ok(x.reflect.topics.some(([, c]) => c === 2));
  assert.deepEqual([n.money.expense, n.money.deposit, n.money.depositDiff, n.kaizen.problems, n.kaizen.minutes], [999, 1000, null, 1, null]);
  const all = daysIn(r, '2026-12-01', '2026-12-31'), two = all.find((y) => y.date === '2026-12-02')!;
  assert.deepEqual([all.reduce((z, y) => z + y.income, 0), Math.round(all.reduce((z, y) => z + y.expense, 0) * 100) / 100], [x.money.income, x.money.expense]);
  assert.deepEqual([two.fix, two.answers.length, two.habits.length, two.kaizen.length, two.workouts.length], ['x', 2, 2, 2, 1]); assert.ok(!all.some((y) => y.date === '2026-12-08')); // аударым кіріс те, шығыс та емес
  const v = verdict(x, n); assert.ok(v.good.some((s) => s.startsWith('Таза қалдық')) && v.good.some((s) => s === 'Шығыс: −65%')); assert.deepEqual(v.empty, []);
});

test('кездейсоқ 2 жылдық дерек: бөлек қайта санаумен бірдей', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const d = base(), day = () => addDays('2025-01-01', Math.floor(rnd() * 730));
  d.tracks = ['Жүгіру', 'English 10 мин', 'Кітап', 'Медитация'].map((t, i) => track('h' + i, t, i));
  for (const h of d.tracks) for (let i = 0; i < 730; i++) if (rnd() < 0.8) d.marks.push({ habit: h.id, date: addDays('2025-01-01', i), status: pick(['done', 'done', 'skip', 'fail']) });
  for (let i = 0; i < 3000; i++) d.money.push(tx('m' + i, day(), pick(['income', 'expense', 'expense', 'transfer']), Math.round(rnd() * 1e6) / 100, pick(['A', 'A / b', 'B', 'C'])));
  for (let i = 0; i < 300; i++) d.sessions.push({ ...DEFAULTS.session, id: 's' + i, date: addDays('2025-01-01', i * 2), status: pick(['done', 'progress']) as any, minutes: 10 + i });
  for (let i = 0; i < 400; i++) d.tasks.push({ ...DEFAULTS.task, id: 't' + i, title: 'x', done: rnd() < 0.6, doneAt: day() });
  const r = prepareLife(d), today = '2026-12-31'; let checks = 0;
  for (const u of ['d', 'w', 'm', 'q', 'y'] as const) for (let k = 0; k < 60; k++) for (const [a, b] of Object.values(pair(lifeSpan(u, day()), today)).filter(Array.isArray) as [string, string][]) {
    const x = collect(r, a, b), days: string[] = []; for (let q = a; q <= b; q = addDays(q, 1)) days.push(q);
    const has = new Set(days), m = d.money.filter((t) => has.has(t.date)), cents = (type: string, c = '') => m.reduce((z, t) => (t.type === type && t.category.startsWith(c) ? z + Math.round(t.amount * 100) : z), 0);
    assert.equal(Math.round((x.money.income ?? 0) * 100), cents('income')); assert.equal(Math.round((x.money.expense ?? 0) * 100), cents('expense')); assert.equal(Math.round((x.money.net ?? 0) * 100), cents('income') - cents('expense'));
    for (const [c, v] of x.money.cats) assert.equal(Math.round(v * 100), cents('expense', c));
    const mk = d.marks.filter((y) => has.has(y.date)), ok = mk.filter((y) => y.status === 'done').length; assert.equal(x.habits.done, mk.length ? ok : null); assert.equal(x.habits.pct, mk.length ? Math.round((ok / mk.length) * 100) : null);
    const run = mk.filter((y) => y.habit === 'h0'); assert.equal(x.health.sportDays, run.length ? run.filter((y) => y.status === 'done').length : null);
    const ses = d.sessions.filter((y) => has.has(y.date) && y.status === 'done'); assert.equal(x.kaizen.minutes, ses.length ? ses.reduce((z, y) => z + y.minutes, 0) : null);
    assert.equal(x.tasks ?? 0, d.tasks.filter((t) => t.done && has.has(t.doneAt!)).length); checks++;
  }
  assert.ok(checks === 600);
});

test('ескі проблемамен бүгін істелген жұмыс бүгінгі сессияға есептеледі, екі рет саналмайды', async () => {
  const K = await import('../src/kaizen/model'); const { entries, totals } = await import('../src/kaizen/results');
  const day = '2026-12-31', p: any = { ...DEFAULTS.problem, id: 'p', date: '2026-12-20', title: 'Ескі', solution: 'Шешім', status: 'solved' };
  const ses = (date: string): any => ({ ...DEFAULTS.session, id: 'session:' + date, date, status: 'done', fields: date === day ? { k1: 'а', k3: 'б' } : {} });
  const c = (x: any, alg: any[] = [], res: any[] = []) => K.dayCounts(day, ses(day), [x], alg, res);
  assert.equal(c(p).problems, 0);
  const q = { ...p, log: K.addLog(p, day, 'd') };
  assert.deepEqual(c(q, [{ ...DEFAULTS.algorithm, date: day }, { ...DEFAULTS.algorithm, date: '2026-12-20', sessionDate: day }, { ...DEFAULTS.algorithm, date: day, sessionDate: '2026-12-20' }], [{ ...DEFAULTS.resource, date: day, type: 'checklist' }, { ...DEFAULTS.resource, date: day, type: 'insight' }]), { answers: 2, problems: 1, decisions: 1, algorithms: 2, rules: 1, insights: 1 });
  const data = (x: any): any => ({ sessions: [ses('2026-12-20'), ses(day)], opt: [], problems: [x], ideas: [], tasks: [], algorithms: [], resources: [] });
  const s = { ...p, log: K.addLog(q, day, 's') }, l = entries(data(s)); assert.deepEqual(l.map((e) => [e.date, e.solved.length, !!e.d.decision]), [[day, 1, true], ['2026-12-20', 0, false]]); assert.equal(totals(l).solved, 1);
  assert.deepEqual(entries(data(p)).map((e) => e.solved.length), [0, 1]); // бұрынғы жазбалар өзгеріссіз
  assert.ok(K.isAuto('Бұл сессияда 0 проблема анықталды, 0 проблемаға шешім қабылданды. Жаңа алгоритм: 0, ереже: 0, инсайт: 0.')); assert.ok(K.isAuto(K.daySummary(day, ses(day), [q], [], [])));
  assert.ok(!K.isAuto(K.daySummary(day, ses(day), [q], [], []) + ' Өзім қостым.')); assert.ok(!K.isAuto('Өз қорытындым'));
});

test('бүгін қаралған ескі проблема аналитикада көрінеді', () => {
  const d = base(), day = '2026-12-31', p = (id: string, date: string, x: any = {}) => ({ ...DEFAULTS.problem, id, date, title: id, ...x });
  d.problems = [p('ескі', '2026-12-10', { solution: 'ш', log: { [day]: 'ad' } }), p('шешілген', '2026-11-10', { status: 'solved', log: { [day]: 'as' } }), p('жаңа', day), p('бөтен', '2026-12-10', { status: 'solved' })];
  const r = prepareLife(d), k = collect(r, day, day).kaizen;
  assert.deepEqual([k.problems, k.born, k.solved, k.open.map((x) => x.text).sort(), k.topics.length, k.topics.every((x) => x.date === day)], [3, 1, 1, ['ескі', 'жаңа'].sort(), 3, true]);
  assert.deepEqual([k.decisions.map((x) => x.text), collect(r, '2026-12-10', '2026-12-10').kaizen.decisions.length], [['ескі: ш'], 0]);
  assert.deepEqual([collect(r, '2026-12-01', day).kaizen.problems, collect(r, '2026-12-10', '2026-12-10').kaizen.problems, collect(r, '2026-11-01', '2026-11-30').kaizen.solved], [4, 2, 0]);
});

test('оптимизацияда қаралған тақырып та көрінеді, бос сессия көрінбейді', () => {
  const d = base(), day = '2026-12-31';
  d.opt = [{ ...DEFAULTS.improve, id: 'improve:1', date: day, title: 'Сынақ тақырып', chosen: 'Таңдау' }, { ...DEFAULTS.improve, id: 'improve:2', date: '2026-12-30' }];
  d.sessions = [{ ...DEFAULTS.session, id: 'session:1', date: day, status: 'done', minutes: 60 }, { ...DEFAULTS.session, id: 'session:2', date: '2026-12-29', fields: { k4: 'Тек талдау' } }, { ...DEFAULTS.session, id: 'session:3', date: '2026-12-28', fields: { k1: 'Бір жауап', summary: 'x' } }];
  const r = prepareLife(d), k = collect(r, day, day).kaizen;
  assert.deepEqual([k.problems, k.topics.map((x) => x.text), k.decisions.map((x) => x.text)], [null, ['Оптимизация: Сынақ тақырып'], ['Таңдау']]);
  assert.deepEqual(collect(r, '2026-12-29', '2026-12-30').kaizen.topics.map((x) => x.text), ['Талдау']);
  assert.deepEqual(collect(r, '2026-12-29', '2026-12-30').kaizen.topics[0].parts, [{ label: 'Не мені мазалады немесе ренжітті?', text: 'Тек талдау' }]);
  assert.deepEqual(collect(r, '2026-12-28', '2026-12-28').kaizen.topics.map((x) => x.parts![0].text), ['Бір жауап']);
});

test('ұзын мәтін қысқармайды, апта мен айда әр күн бөлек', () => {
  const long = 'Өте ұзын ой '.repeat(80).trim(), d = base(), days = ['2026-12-28', '2026-12-29', '2026-12-31', '2026-12-05', '2026-10-02'];
  d.sessions = days.map((date) => ({ ...DEFAULTS.session, id: 'session:' + date, date, status: 'done' as const, fields: { k2: date + ' ' + long, k4: long }, digest: { decision: date + ' шешім ' + long } }));
  const r = prepareLife(d), get = (u: any) => { const s = lifeSpan(u, '2026-12-31'); return collect(r, s.from, s.to).kaizen; };
  for (const [u, n] of [['d', 1], ['w', 3], ['m', 4], ['q', 5], ['y', 5]] as const) {
    const k = get(u); assert.equal(k.topicCount, n); assert.equal(new Set(k.topics.map((x) => x.date)).size, n);
    for (const x of k.topics) assert.deepEqual(x.parts!.map((y) => y.text), [x.date + ' ' + long, long]);
    assert.equal(k.decisions.length, n); for (const x of k.decisions) assert.equal(x.text, x.date + ' шешім ' + long);
  }
});
