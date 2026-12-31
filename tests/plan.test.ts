import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize } from '../src/lib/types';
import { YEARS, canParent, clock, inPlace, join, layout, moveAsk, merge, moveColumn, movePlace, orderAt, passes, NOFILTER, setParent, shown, swap, twins, wrongDates, yearsOf, type Patch, type S } from '../src/plan/model';

const it = (id: string, p: Partial<S> = {}): S => ({ ...DEFAULTS.sitem, id, title: id, order: 0, ...p });
const run = (all: S[], ps: Patch[]) => all.map((x) => ({ ...x, ...Object.assign({}, ...ps.filter(([i]) => i === x.id).map(([, p]) => p)) }) as S);
const cols = (all: S[]) => Object.fromEntries(YEARS.map((y) => [y, all.filter((x) => inPlace(x, y)).map((x) => x.id).sort().join()]));
const map = (all: S[], open = new Set(['p:y1', 'p:y2', 'p:y3', 'p:y4', 'p:y5', 'p:none'])) => Object.fromEntries(YEARS.map((y) => [y, layout(all, new Set([...open, ...all.flatMap((x) => YEARS.map((p) => `${p}|${x.id}`))])).filter((n) => n.kind === 'item' && n.place === y).map((n) => n.id).sort().join()]));

test('5 жыл: 31.12.2026 → 31.12.2031, әр жылдың мерзімі, қолмен қойылған мерзім', () => {
  const y = yearsOf('2026-12-31'); assert.deepEqual([y[0].from, y[0].to, y[1].from, y[4].from, y[4].to], ['2026-12-31', '2027-12-31', '2028-01-01', '2031-01-01', '2031-12-31']);
  assert.deepEqual(['2026-12-30', '2026-12-31', '2027-12-31', '2028-01-01', '2031-12-31', '2032-01-01'].map((d) => clock('2026-12-31', d).now), [0, 1, 1, 2, 5, 6]);
  assert.equal(yearsOf('2028-02-29')[0].to, '2029-02-28'); assert.equal(clock('2026-12-31', '2026-12-31').left, 1826);
  const e = yearsOf('2026-12-31', ['2027-11-30', '', '2035-01-01', '2020-01-01', '2032-03-01']); assert.deepEqual(e.map((x) => x.to), ['2027-11-30', '2028-12-31', '2029-12-31', '2030-12-31', '2032-03-01']); assert.equal(e[1].from, '2027-12-01'); for (let i = 1; i < 5; i++) assert.ok(e[i].from > e[i - 1].to);
});
test('жылын ауыстыру: доска мен карта бірдей, тармақтары ілеседі', () => {
  const all = [it('a', { places: ['y3'] }), it('b', { places: ['y3'], parentId: 'a' }), it('c', { places: ['y1'], parentId: 'a' }), it('d', { places: ['y1', 'y2', 'y3'] })];
  const next = run(all, movePlace(all, 'a', 'y3', 'y4')); assert.deepEqual(cols(next), { y1: 'c,d', y2: 'd', y3: 'd', y4: 'a,b', y5: '' }); assert.deepEqual(map(next), cols(next));
  const n2 = run(next, moveColumn(next, 'd', 'place', 'y2', 'y5')); assert.deepEqual(n2.find((x) => x.id === 'd')!.places, ['y1', 'y5', 'y3']); assert.deepEqual(map(n2), cols(n2));
  assert.deepEqual(swap(['y1'], 'y1', 'none'), []); assert.deepEqual(swap([], 'none', 'y2'), ['y2']); assert.deepEqual(swap(['y1', 'y2'], 'y1', 'y2'), ['y2']);
});
test('иерархия: айналып қалмайды, басқа жылға ілеседі', () => {
  const all = [it('a', { places: ['y1'] }), it('b', { places: ['y1'], parentId: 'a' }), it('c', { places: ['y1'], parentId: 'b' }), it('z', { places: ['y2'] })];
  assert.equal(canParent(all, 'a', 'c'), false); assert.deepEqual(setParent(all, 'a', 'c'), []); assert.deepEqual(setParent(all, 'a', 'a'), []);
  const n = run(all, setParent(all, 'b', 'z', 'y1', 'y2')); assert.deepEqual(cols(n), { y1: 'a', y2: 'b,c,z', y3: '', y4: '', y5: '' }); assert.equal(n[1].parentId, 'z');
  const loop = [it('x', { places: ['y1'], parentId: 'y' }), it('y', { places: ['y1'], parentId: 'x' })]; assert.ok(layout(loop, new Set(['p:y1'])).length > 0); // бүлінген дерек те ілінбейді
  const lost = [it('k', { places: ['y1'], parentId: 'жоқ' })]; assert.equal(map(lost).y1, 'k'); // негізгісі жойылса да көрінеді
});
test('кездейсоқ 3000 әрекеттен кейін доска = карта', () => {
  let s = 5; const rnd = (n: number) => (s = (s * 16807) % 2147483647) % n; let all = Array.from({ length: 40 }, (_, i) => it('i' + i, { places: [YEARS[i % 5]], order: i }));
  for (let k = 0; k < 3000; k++) { const x = all[rnd(40)], to = [...YEARS, 'none'][rnd(6)], from = x.places[0] ?? 'none'; all = run(all, rnd(3) ? movePlace(all, x.id, from, to) : setParent(all, x.id, rnd(4) ? all[rnd(40)].id : null)); if (k % 100 === 0) assert.deepEqual(map(all), cols(all)); }
  assert.ok(all.every((x) => new Set(x.places).size === x.places.length)); assert.equal(all.length, 40);
});
test('карта: миссия → жыл → үш сұрақ → мақсат; сұрағын ауыстыру', () => {
  const all = [it('m', { title: 'Миссия мәтіні', places: ['mission'] }), it('a', { places: ['y1'], ask: 'be' }), it('b', { places: ['y1'], ask: 'be', parentId: 'a' }), it('c', { places: ['y1'] })];
  const l = layout(all, new Set(['p:y1', 'p:y2']), { y1: '31.12.2027 дейін' }), n = (k: string) => l.find((x) => x.key === k)!;
  assert.deepEqual(n('root').text, ['МИССИЯ', 'Миссия мәтіні']); assert.deepEqual(n('p:y1').text, ['1-жыл', '31.12.2027 дейін']); assert.equal(n('p:y1').parent, 'root');
  assert.deepEqual(l.filter((x) => x.kind === 'ask').map((x) => x.key), ['y1?be', 'y1?have', 'y1?do', 'y1?none', 'y2?be', 'y2?have', 'y2?do']); assert.equal(n('y1|a').parent, 'y1?be'); assert.equal(n('y1|c').parent, 'y1?none');
  const x = run(all, moveAsk(all, 'a', 'do')); assert.deepEqual(x.map((i) => i.ask), ['', 'do', 'do', '']); assert.ok(!layout(all, new Set(['p:y1', 'y1?be'])).some((i) => i.key === 'y1|a'));
  assert.deepEqual(join([['a', { dx: 1 }]], [['a', { ask: 'be' }]]), [['a', { dx: 1, ask: 'be' }]]);
});
test('карта: түйіндер қабаттаспайды, қолмен жылжытқаны сақталады', () => {
  const all = Array.from({ length: 60 }, (_, i) => it('n' + i, { title: 'Ұзын атаулы мақсат '.repeat(1 + (i % 5)), places: [YEARS[i % 5]], order: i, parentId: i > 30 ? 'n' + (i - 5) : null }));
  const l = layout(all, new Set([...YEARS.map((y) => 'p:' + y), ...all.map((x, i) => `${YEARS[i % 5]}|${x.id}`)])); assert.equal(l.filter((n) => n.kind === 'item').length, 60);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) assert.ok(Math.abs(l[i].x - l[j].x) >= (l[i].w + l[j].w) / 2 - 1 || Math.abs(l[i].y - l[j].y) >= (l[i].h + l[j].h) / 2 - 1, l[i].key + ' ' + l[j].key);
  const a = layout([it('a', { places: ['y1'] })], new Set(['p:y1'])).find((n) => n.id === 'a')!, b = layout([it('a', { places: ['y1'], dx: 30, dy: -20 })], new Set(['p:y1'])).find((n) => n.id === 'a')!; assert.deepEqual([b.x - a.x, b.y - a.y], [30, -20]);
});
test('қайталану, біріктіру, қате мерзім', () => {
  const all = [it('1', { title: '2028 жылдың соңына дейін көп кітап оқу', places: ['y2'], due: '2028-12-28', order: 1 }), it('2', { title: '2029 жылдың соңына дейін көп кітап оқу.', places: ['y3'], due: '2028-12-28', order: 2, desc: 'мәтін' }), it('3', { title: '2028 жыл: 20 рет тартылу', places: ['y2'] }), it('4', { title: '2029 жыл: 25 рет тартылу', places: ['y3'], links: ['2'] }), it('5', { parentId: '2', places: ['y3'] })];
  assert.deepEqual(twins(all).map((l) => l.map((x) => x.id)), [['1', '2']]); assert.deepEqual(wrongDates(all, '2026-12-31').map((x) => x.id), ['2']);
  const m = merge(all, ['1', '2']), n = run(all, m.patches).filter((x) => !m.gone.includes(x.id)); assert.deepEqual(n[0].places, ['y2', 'y3']); assert.match(n[0].note, /2029 жылдың[\s\S]*мәтін/); assert.deepEqual(n.find((x) => x.id === '4')!.links, ['1']); assert.equal(n.find((x) => x.id === '5')!.parentId, '1');
});
test('реті, іздеу, жауапсыз сұрақ, normalize', () => {
  const l = [it('a', { order: 1 }), it('b', { order: 2 })]; assert.deepEqual([orderAt(l, 0), orderAt(l, 1), orderAt(l, 2), orderAt([], 0)], [0, 1.5, 3, 0]);
  assert.ok(passes(it('x', { title: 'Қаржы қоры' }), { ...NOFILTER, q: 'каржы' })); assert.ok(!passes(it('x', { places: ['y1'] }), { ...NOFILTER, place: 'y2' }));
  assert.equal(shown([it('sitem:q:a:0', { title: 'Сұрақ' }), it('sitem:q:a:1', { title: 'Сұрақ', desc: 'Жауап' })]).length, 1);
  const r = normalize({ id: 's', kind: 'sitem', updatedAt: 5, data: { title: 'т', places: ['y1', 3], areas: ['Қаржы'], links: ['q'], parentId: 'p' } })!; assert.deepEqual([(r.data as any).places, (r.data as any).areas, (r.data as any).links, (r.data as any).parentId, (r.data as any).status], [['y1'], ['Қаржы'], ['q'], 'p', '']);
});
