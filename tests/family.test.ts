import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize, type Person } from '../src/lib/types';
import { ME, ageText, build, findPeople, isAncestor, older, orphansOf, readDate, ataName, lostWithout, type P } from '../src/family/model';
import { folded, reveal, treeLayout, W, H, type Layout } from '../src/family/layout';
import { pdfOf } from '../src/family/export';
let n = 0;
const p = (id: string, sex: 'm' | 'f' | '', o: Partial<Person> = {}): P => ({ ...DEFAULTS.person, id: id === 'me' ? ME : id, name: id, sex, created: ++n, ...o });
const fam = () => [
  p('me', 'm', { father: 'f', mother: 'm', born: '2000' }), p('f', 'm', { father: 'ff', mother: 'fm', born: '1970' }), p('m', 'f', { father: 'mf', mother: 'mm', born: '1972' }),
  p('ff', 'm', { father: 'fff' }), p('fm', 'f'), p('fff', 'm', { father: 'ffff' }), p('ffff', 'm', { father: 'f5' }), p('f5', 'm', { father: 'f6' }), p('f6', 'm', { father: 'f7' }), p('f7', 'm'), p('mf', 'm', { father: 'mff' }), p('mm', 'f'), p('mff', 'm'),
  p('koke', 'm', { father: 'ff', mother: 'fm' }), p('tate', 'f', { father: 'ff', mother: 'fm' }), p('kokeW', 'f', { spouses: ['koke'] }), p('nemere', 'm', { father: 'koke', mother: 'kokeW' }), p('zhien', 'f', { mother: 'tate' }),
  p('naga', 'm', { father: 'mf', mother: 'mm', born: '1965' }), p('nini', 'm', { father: 'mf', mother: 'mm', born: '1980' }), p('napke', 'f', { father: 'mf', than: { id: 'm', older: true } }), p('bole', 'm', { mother: 'napke' }), p('nbala', 'm', { father: 'naga' }),
  p('aga', 'm', { father: 'f', mother: 'm', born: '1995' }), p('ini', 'm', { father: 'f', mother: 'm', born: '2005' }), p('qar', 'f', { father: 'f', mother: 'm', than: { id: ME, older: false } }), p('bro', 'm', { father: 'f' }), p('agaW', 'f', { spouses: ['aga'] }), p('agaS', 'm', { father: 'aga', mother: 'agaW' }), p('qarS', 'm', { mother: 'qar' }),
  p('w', 'f', { spouses: [ME], father: 'wf' }), p('wf', 'm'), p('son', 'm', { father: ME, mother: 'w' }), p('dau', 'f', { father: ME, mother: 'w' }), p('sonS', 'm', { father: 'son' }), p('dauS', 'm', { mother: 'dau' }), p('alone', '', { call: 'Құда' }),
];
test('туыстық атаулар', () => {
  const g = build(fam()), want: Record<string, string> = { f: 'Әкем', m: 'Анам', ff: 'Атам', fm: 'Әжем', fff: 'Арғы атам', ffff: 'Бабам', f5: 'Түп атам', f6: 'Тек атам', f7: '8-атам', mf: 'Нағашы атам', mm: 'Нағашы әжем', mff: 'Нағашы арғы атам', koke: 'Көкем', tate: 'Тәтем', kokeW: 'Жеңгем', nemere: 'Немере бауырым', zhien: 'Жиен бауырым', naga: 'Нағашы ағам', nini: 'Нағашы ағам', napke: 'Нағашы әпкем', bole: 'Бөлем', nbala: 'Нағашы бауырым', aga: 'Ағам', ini: 'Інім', qar: 'Қарындасым', bro: 'Бауырым', agaW: 'Жеңгем', agaS: 'Ағамның ұлы', qarS: 'Жиенім', w: 'Жұбайым', wf: 'Қайын атам', son: 'Ұлым', dau: 'Қызым', sonS: 'Немерем', dauS: 'Жиен немерем', alone: 'Құда' };
  for (const [id, l] of Object.entries(want)) assert.equal(g.rel.get(id)!.label, l, id);
  assert.deepEqual(['f', 'mff', 'aga', 'wf', 'alone'].map((x) => g.rel.get(x)!.side), ['father', 'mother', 'own', 'spouse', 'other']);
  assert.deepEqual(g.spouses('f').map((x) => x.id), ['m'], 'ортақ баласы барлар жұбай болып көрінеді'); assert.deepEqual(g.sibs(ME).map((x) => x.id).sort(), ['aga', 'bro', 'ini', 'qar']);
  assert.equal(ataName(6), 'Тек атам'); assert.ok(isAncestor(g, 'f7', ME)); assert.ok(!isAncestor(g, ME, 'f')); assert.ok(lostWithout(g, 'ff') >= 5); assert.equal(lostWithout(g, 'sonS'), 0);
});
test('күн оқу, үлкен-кіші', () => {
  for (const [a, b] of [['1950', '1950'], ['12.05.1950', '1950-05-12'], ['5.1950', '1950-05'], ['', ''], ['31.02.1950', null], ['белгісіз', null], ['1950 ж.', '1950'], ['1950-05-12', '1950-05-12']] as const) assert.equal(readDate(a), b, a);
  assert.equal(older(p('a', 'm', { born: '1950' }), p('b', 'm', { born: '1950-05-01' })), null); assert.equal(older(p('a', 'm', { born: '1949' }), p('b', 'm', { born: '1950-05-01' })), true);
});
test('тұйық байланыста қатып қалмайды', () => { const g = build([p('me', 'm', { father: 'a' }), p('a', 'm', { father: 'b' }), p('b', 'm', { father: 'a' })]); assert.ok(treeLayout(g, new Set()).nodes.length >= 2); assert.ok(!isAncestor(g, 'zz', ME)); });
const apart = (l: Layout, name: string) => { for (let i = 0; i < l.nodes.length; i++) for (let j = i + 1; j < l.nodes.length; j++) { const a = l.nodes[i], b = l.nodes[j]; assert.ok(Math.abs(a.x - b.x) >= W - 1 || Math.abs(a.y - b.y) >= H - 1, `${name}: ${a.id} мен ${b.id} беттеседі`); } };
test('ағашта әр адам бір рет, беттеспейді', () => {
  const g = build(fam()), all = g.list.filter((x) => x.id !== 'alone').map((x) => x.id).sort();
  for (const [name, f] of [['tree', treeLayout]] as const) { const l = f(g, new Set()); assert.deepEqual(l.nodes.map((x) => x.id).sort(), all, name); apart(l, name); for (const id of all) { const c = f(g, new Set([id])); assert.equal(new Set(c.nodes.map((x) => x.id)).size, c.nodes.length); apart(c, `${name} жабық ${id}`); } }
});
test('кездейсоқ 300 адам: беттеспейді, тез есептеледі', () => {
  let s = 7; const r = (k: number) => (s = (s * 16807) % 2147483647) % k; const l: P[] = [p('me', 'm')];
  for (let i = 0; i < 300; i++) { const b = l[r(l.length)], id = 'x' + i, k = r(5); if (k === 0 && !b.father) { l.push(p(id, 'm')); b.father = id; } else if (k === 1 && !b.mother) { l.push(p(id, 'f')); b.mother = id; } else if (k === 2) l.push(p(id, b.sex === 'm' ? 'f' : 'm', { spouses: [b.id] })); else l.push(p(id, r(2) ? 'm' : 'f', b.sex === 'f' ? { mother: b.id } : { father: b.id })); }
  const g = build(l), t = Date.now(); for (const [name, f] of [['tree', treeLayout]] as const) { const x = f(g, new Set()); assert.equal(x.nodes.length, g.list.length, name); apart(x, name); } assert.ok(Date.now() - t < 1500);
});
test('PDF құрылымы', async () => { const t = await pdfOf(new Uint8Array([255, 216, 255, 217]), 800, 400).text(); assert.match(t, /^%PDF-1\.4/); assert.match(t, /MediaBox\[0 0 1190 595\]/); const at = Number(t.match(/startxref\n(\d+)/)![1]); assert.ok(Number.isFinite(at)); assert.match(t, /%%EOF$/); });

test('сақталған адам мен оқиға қайта оқылғанда ештеңесі жоғалмайды', () => {
  const person = { name: 'А', sex: 'm', born: '1990-01-02', died: '2020', dead: true, place: 'ж', father: 'f', mother: 'm', spouses: ['a', 'b'], call: 'к', than: { id: ME, older: true }, bio: 'б', history: 'т', note: 'е', face: 'p', created: 5 };
  const ev = { date: '1999', title: 'т', text: 'м', people: ['a', 'b'], created: 7 }, ph = { person: 'a', data: 'data:image/jpeg;base64,AA', caption: 'с', date: '2001', doc: '', created: 9 };
  for (const [kind, data] of [['person', person], ['famevent', ev], ['personphoto', ph]] as const) { assert.deepEqual(Object.keys(data).sort(), Object.keys(DEFAULTS[kind]).sort()); assert.deepEqual(normalize({ id: 'x', kind, data, updatedAt: 1 })!.data, data); }
});

test('жасы: толық күнмен дәл, тек жылмен аралық, марқұмда қайтқан жасы', () => {
  const a = (born: string, o: object = {}) => ageText({ ...DEFAULTS.person, born, ...o }, '2027-01-02');
  assert.deepEqual([a('1970-01-03'), a('1970-01-02'), a('1970'), a('2027'), a('2027-05-01'), a(''), a('1940', { dead: true }), a('1940', { died: '2012' }), a('1940-05-01', { died: '2012-04-30' })], ['56 жас', '57 жас', '56–57 жас', '0 жас', '', '', '', '71–72 жас', '71 жас']);
});

test('ата-бабаның жұбайы өз жағында, жұбайының қасында тұрады', () => {
  const l = [p(ME, 'm', { father: 'f', mother: 'm' }), p('f', 'm', { father: 'ff' }), p('m', 'f', { father: 'mf' }), p('ff', 'm'), p('mf', 'm'), p('ffw', 'f', { spouses: ['ff'] }), p('mfw', 'f', { spouses: ['mf'] }), p('k', 'm', { father: 'ff' }), p('n1', 'f', { father: 'mf' }), p('n2', 'f', { father: 'mf' }), p('kw', 'f', { spouses: ['k'], father: 'kwf' }), p('kwf', 'm')];
  const g = build(l), t = treeLayout(g, new Set()), at = (id: string) => t.nodes.find((n) => n.id === id)!; apart(t, 'tree'); assert.equal(t.nodes.length, l.length);
  for (const [a, b] of [['ff', 'ffw'], ['mf', 'mfw']]) { assert.equal(at(a).y, at(b).y); assert.ok(Math.abs(at(a).x - at(b).x) < W * 1.3, b); }
  const X = (ids: string[]) => ids.map((i) => at(i).x), left = ['f', 'ff', 'ffw', 'k', 'kw', 'kwf'], right = ['m', 'mf', 'mfw', 'n1', 'n2']; assert.ok(Math.max(...X(left)) < Math.min(...X(right)), 'әке жағы сол жақта, ана жағы оң жақта');
  assert.deepEqual(orphansOf(g, 'ff', 'ffw').map((x) => x.id).sort(), ['f', 'k']); assert.deepEqual(orphansOf(g, 'ff', 'kwf'), []);
});

test('іздеу: бір әріптен, қазақ әрпінсіз де, аты басталғандар бірінші', () => {
  const g = build([p(ME, 'm', { father: 'f' }), p('f', 'm', { name: 'Ерақ Темірғазы' }), p('a', 'f', { name: 'Ақерке', father: 'f' }), p('b', 'm', { name: 'Темірлан', father: 'f' }), p('z', 'm', { name: 'Темір' })]), ids = (q: string) => findPeople(g, q).map((x) => x.id);
  assert.deepEqual(ids('акерке'), ['a']); assert.deepEqual(ids('ТЕМИР'), ['b', 'f']); assert.deepEqual(ids('әкем'), ['f']); assert.deepEqual(ids(' '), []); assert.deepEqual(ids('жоқ адам'), []);
});

test('алғаш ашқанда алыс тармақ жиналады, іздегенде тек керегі ашылады', () => {
  const g = build(fam()), c = folded(g), l = treeLayout(g, c), ids = l.nodes.map((n) => n.id); apart(l, 'жиналған'); assert.ok(c.has('koke') && !c.has('aga') && !c.has('f') && !ids.includes('nemere') && ids.includes('koke'));
  assert.equal(l.nodes.find((n) => n.id === 'koke')!.hidden, 1);
  const r = reveal(g, c, 'nemere'); assert.ok(!r.has('koke')); assert.ok(r.has('tate')); assert.ok(treeLayout(g, r).nodes.some((n) => n.id === 'nemere')); assert.equal(reveal(g, c, 'f'), c);
  for (const p of g.list) if (p.id !== 'alone') assert.ok(treeLayout(g, reveal(g, c, p.id)).nodes.some((n) => n.id === p.id), p.id);
});
test('нағашы атауы маған қарап айтылады', () => { const g = build([p(ME, 'm', { mother: 'm', born: '2000' }), p('m', 'f', { father: 'mf', born: '1958' }), p('mf', 'm'), p('a', 'f', { father: 'mf', born: '1959' }), p('b', 'm', { father: 'mf', born: '2003' }), p('c', 'm', { father: 'mf' })]); assert.deepEqual(['a', 'b', 'c'].map((x) => g.rel.get(x)!.label), ['Нағашы әпкем', 'Нағашы інім', 'Нағашы ағам']); });

test('атамның ер бауыры: інісі не ағасы емес, «бауыры»', () => { const g = build([p(ME, 'm', { father: 'f' }), p('f', 'm', { father: 'ff' }), p('ff', 'm', { father: 'fff', born: '1923' }), p('fff', 'm'), p('b', 'm', { father: 'fff', than: { id: 'ff', older: false } }), p('c', 'm', { father: 'fff', born: '1920' }), p('bs', 'm', { father: 'b' })]); assert.deepEqual(['b', 'c', 'bs'].map((x) => g.rel.get(x)!.label), ['Атамның бауыры', 'Атамның бауыры', 'Атамның бауырының ұлы']); });
