// Шежіренің есебі. Сақталатын байланыс: әкесі, анасы, жұбайы. Қалғаны (бала, бауыр, туыстық атау, жағы) осы жерде шығарылады.
import * as store from '../lib/store';
import { DEFAULTS, type Person } from '../lib/types';
import { daysInMonth } from '../lib/dates';

export type P = Person & { id: string };
export const ME = 'person:me';
export type Side = 'own' | 'father' | 'mother' | 'spouse' | 'other';
export const SIDES: [Side, string][] = [['father', 'Әке жағым'], ['mother', 'Ана жағым'], ['own', 'Өз отбасым'], ['spouse', 'Жұбайым жағы'], ['other', 'Байланыссыз']];
// steps: менен осы адамға дейінгі жол: f әке, m ана, s бауыр, c бала, w жұбай
export interface Rel { label: string; side: Side; steps: string; prev: string; gen: number }
export interface Graph { byId: Map<string, P>; list: P[]; rel: Map<string, Rel>; kids: (id: string) => P[]; sibs: (id: string) => P[]; spouses: (id: string) => P[] }

// ---------- күн: «1950», «1950-05» не «1950-05-12»
export const validDate = (s: string) => { const m = s.match(/^(\d{4})(?:-(\d\d))?(?:-(\d\d))?$/); return !!m && (!m[2] || (+m[2] >= 1 && +m[2] <= 12)) && (!m[3] || (+m[3] >= 1 && +m[3] <= daysInMonth(+m[1], +m[2]))); };
export function readDate(text: string): string | null {
  const t = text.trim().replace(/[жг]\.?$/i, '').trim(); if (!t) return '';
  let m = t.match(/^(\d{4})$/); if (m) return m[1];
  m = t.match(/^(\d{1,2})[./-](\d{4})$/); const two = (x: string) => x.padStart(2, '0'); let out = '';
  if (m) out = `${m[2]}-${two(m[1])}`;
  else if ((m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/))) out = `${m[3]}-${two(m[2])}-${two(m[1])}`;
  else if ((m = t.match(/^(\d{4})-(\d\d)-(\d\d)$/))) out = t;
  return out && validDate(out) ? out : null;
}
export const showDate = (s: string) => s.split('-').reverse().join('.');
export const isDead = (p: Person) => p.dead || !!p.died;
export const lifeSpan = (p: Person) => (p.born || p.died ? `${p.born.slice(0, 4) || '?'} – ${p.died ? p.died.slice(0, 4) : p.dead ? '?' : ''}`.replace(/ – $/, '') : p.dead ? 'марқұм' : '');
export function ageOf(p: Person, today: string): number | null {
  const end = p.died || (p.dead ? '' : today); if (!p.born || !end) return null;
  const n = +end.slice(0, 4) - +p.born.slice(0, 4); if (p.born.length < 10 || end.length < 10) return p.born.length === 10 || end.length === 10 || n >= 0 ? n : null;
  return n - (end.slice(5) < p.born.slice(5) ? 1 : 0);
}
// тек жылы белгілі болса, туған күні өтті ме белгісіз: «56–57 жас»
export function ageText(p: Person, today: string): string {
  const n = ageOf(p, today), end = p.died || today; if (n === null || n < 0) return '';
  return `${n > 0 && (p.born.length < 10 || end.length < 10) ? `${n - 1}–${n}` : n} жас`;
}

// ---------- кім үлкен: туған күні, ол болмаса қосқан кездегі белгі
export function older(a: P, b: P): boolean | null {
  const n = Math.min(a.born.length, b.born.length); if (n >= 4 && a.born.slice(0, n) !== b.born.slice(0, n)) return a.born.slice(0, n) < b.born.slice(0, n);
  if (a.than?.id === b.id) return a.than.older; if (b.than?.id === a.id) return !b.than.older;
  return null;
}
const byAge = (a: P, b: P) => { const o = older(a, b); return o === null ? a.created - b.created || a.id.localeCompare(b.id) : o ? -1 : 1; };

// ---------- қазақша атау
const gen = (w: string) => {
  const t = w.trim().toLowerCase(), last = [...t].reverse().find((c) => 'аоұыяюёуәөүіеэи'.includes(c)) ?? 'а', soft = 'әөүіеэи'.includes(last), c = t.slice(-1);
  return w + (('аоұыяюёуәөүіеэимнң'.includes(c) ? 'н' : 'бвгдпткқсшчщцфхһ'.includes(c) && !'бвгд'.includes(c) ? 'т' : 'бвгд'.includes(c) ? 'т' : 'д') + (soft ? 'ің' : 'ың'));
};
const ATA = ['Әкем', 'Атам', 'Арғы атам', 'Бабам', 'Түп атам', 'Тек атам'];
export const ataName = (n: number, mother = false) => { const t = ATA[n - 1] ?? `${n + 1}-атам`; return !mother ? t : n === 1 ? 'Анам' : 'Нағашы ' + t.toLowerCase(); };
const third = (step: string, from: P, to: P) => {
  const x = to.sex, o = older(to, from);
  if (step === 'f') return 'әкесі'; if (step === 'm') return 'анасы'; if (step === 'w') return 'жұбайы';
  if (step === 'c') return x === 'm' ? 'ұлы' : x === 'f' ? 'қызы' : 'баласы';
  if (!x || o === null) return x === 'f' ? 'қыз бауыры' : 'бауыры';
  return x === 'm' ? (o ? 'ағасы' : 'інісі') : o ? 'әпкесі' : from.sex === 'f' ? 'сіңлісі' : 'қарындасы';
};
function kin(steps: string, path: P[], prevLabel: string): string {
  const p = path[path.length - 1], from = path[path.length - 2], me = path[0], x = p.sex, o = older(p, from), m = x === 'm', f = x === 'f', n = steps.length, rest = () => `${gen(prevLabel)} ${third(steps.slice(-1), from, p)}`;
  if (/^f+$/.test(steps)) return ataName(n);
  if (/^mf*$/.test(steps)) return ataName(n, true);
  if (steps === 'fm') return 'Әжем'; if (steps === 'mm') return 'Нағашы әжем';
  // ата-әженің ер бауыры үлкен-кішісіне қарамай «бауыры» делінеді
  if (/^[fm]{2,}s$/.test(steps) && m) return `${gen(prevLabel)} бауыры`;
  const through = from.sex, spouseOlder = path.length > 2 ? older(from, path[path.length - 3]) : null;
  switch (steps) {
    case 's': return !x ? 'Бауырым' : o === null ? (m ? 'Бауырым' : 'Қыз бауырым') : m ? (o ? 'Ағам' : 'Інім') : o ? 'Әпкем' : me.sex === 'f' ? 'Сіңлім' : 'Қарындасым';
    case 'c': return m ? 'Ұлым' : f ? 'Қызым' : 'Балам';
    case 'w': return 'Жұбайым';
    case 'fs': return m ? 'Көкем' : f ? 'Тәтем' : rest();
    // нағашының аға-іні екені анама емес, маған қарап аталады
    case 'ms': { const young = older(p, me) === false; return m ? (young ? 'Нағашы інім' : 'Нағашы ағам') : f ? (young ? (me.sex === 'f' ? 'Нағашы сіңлім' : 'Нағашы қарындасым') : 'Нағашы әпкем') : rest(); }
    case 'fsc': return through === 'm' ? 'Немере бауырым' : through === 'f' ? 'Жиен бауырым' : rest();
    case 'msc': return through === 'm' ? 'Нағашы бауырым' : through === 'f' ? 'Бөлем' : rest();
    case 'sc': return through === 'f' ? 'Жиенім' : rest();
    case 'cc': return through === 'f' ? 'Жиен немерем' : 'Немерем';
    case 'ccc': return 'Шөберем'; case 'cccc': return 'Шөпшегім';
    case 'wf': return 'Қайын атам'; case 'wm': return 'Қайын енем';
    case 'ws': return o === null || !x || me.sex === 'f' ? rest() : o ? (m ? 'Қайын ағам' : 'Қайын бикем') : 'Балдызым';
    case 'sw': return spouseOlder === null || !through ? rest() : through === 'm' ? (spouseOlder ? 'Жеңгем' : 'Келінім') : spouseOlder ? 'Жездем' : 'Күйеу балам';
    case 'fsw': return through === 'm' ? 'Жеңгем' : through === 'f' ? 'Жездем' : rest();
    case 'msw': return through === 'm' ? 'Нағашы жеңгем' : through === 'f' ? 'Нағашы жездем' : rest();
    case 'cw': return through === 'm' ? 'Келінім' : through === 'f' ? 'Күйеу балам' : rest();
    case 'cwf': return 'Құдам'; case 'cwm': return 'Құдағиым';
  }
  return rest();
}

// ---------- граф
export function build(records: P[]): Graph {
  const byId = new Map(records.map((p) => [p.id, p]));
  if (!byId.has(ME)) byId.set(ME, { ...DEFAULTS.person, sex: 'm', id: ME });
  const list = [...byId.values()], children = new Map<string, P[]>(), pair = new Map<string, Set<string>>();
  const link = (a: string, b: string) => { if (a === b || !byId.has(a) || !byId.has(b)) return; for (const [x, y] of [[a, b], [b, a]]) { const s = pair.get(x); if (s) s.add(y); else pair.set(x, new Set([y])); } };
  for (const p of list) {
    for (const k of new Set([p.father, p.mother])) if (k && byId.has(k)) { const l = children.get(k); if (l) l.push(p); else children.set(k, [p]); }
    if (p.father && p.mother) link(p.father, p.mother);
    p.spouses.forEach((s) => link(p.id, s));
  }
  const kids = (id: string) => [...(children.get(id) ?? [])].sort(byAge);
  const sibs = (id: string) => { const p = byId.get(id); if (!p) return []; const s = new Map<string, P>(); for (const k of [p.father, p.mother]) for (const x of children.get(k) ?? []) if (x.id !== id && k) s.set(x.id, x); return [...s.values()].sort(byAge); };
  const spouses = (id: string) => [...(pair.get(id) ?? [])].map((x) => byId.get(x)!).sort((a, b) => a.created - b.created);
  const rel = new Map<string, Rel>([[ME, { label: byId.get(ME)!.call.trim() || 'Мен', side: 'own', steps: '', prev: '', gen: 0 }]]), paths = new Map<string, P[]>([[ME, [byId.get(ME)!]]]), queue = [ME];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i], p = byId.get(id)!, r = rel.get(id)!, path = paths.get(id)!;
    const near: [string, P | undefined, number][] = [['f', byId.get(p.father), -1], ['m', byId.get(p.mother), -1], ...sibs(id).map((x) => ['s', x, 0] as [string, P, number]), ...kids(id).map((x) => ['c', x, 1] as [string, P, number]), ...spouses(id).map((x) => ['w', x, 0] as [string, P, number])];
    for (const [step, q, g] of near) {
      if (!q || rel.has(q.id)) continue;
      const steps = r.steps + step, way = [...path, q];
      rel.set(q.id, { steps, prev: id, gen: r.gen + g, side: steps[0] === 'f' ? 'father' : steps[0] === 'm' ? 'mother' : steps[0] === 'w' ? 'spouse' : 'own', label: q.call.trim() || kin(steps, way, r.label) });
      paths.set(q.id, way); queue.push(q.id);
    }
  }
  for (const p of list) if (!rel.has(p.id)) rel.set(p.id, { label: p.call.trim() || 'Туыс', side: 'other', steps: '?', prev: '', gen: 0 });
  return { byId, list, rel, kids, sibs, spouses };
}
export const nameOf = (g: Graph, id: string) => { const p = g.byId.get(id); return !p ? '' : p.name.trim() || (id === ME ? 'Мен' : 'Аты белгісіз'); };

// ---------- қосу
export type Link = 'father' | 'mother' | 'aga' | 'ini' | 'apke' | 'qaryn' | 'bro' | 'sis' | 'son' | 'daughter' | 'spouse' | 'other';
export const SEX: Record<Link, Person['sex']> = { father: 'm', mother: 'f', aga: 'm', ini: 'm', apke: 'f', qaryn: 'f', bro: 'm', sis: 'f', son: 'm', daughter: 'f', spouse: '', other: '' };
export const sexFor = (base: P | undefined, link: Link): Person['sex'] => (link === 'spouse' ? (base?.sex === 'm' ? 'f' : base?.sex === 'f' ? 'm' : '') : SEX[link]);
export const people = () => store.list('person') as P[];
const raw = (id: string): Person => store.get<'person'>(id) ?? { ...DEFAULTS.person, ...(id === ME && { sex: 'm' as const }) };
const fold = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
// аты бірдей адам: туған күні де қайшы келмесе ғана
export const sameName = (name: string, born = '', list = people()) => { const n = fold(name); return n.length < 2 ? [] : list.filter((p) => { if (!fold(p.name)) return false; const k = Math.min(born.length, p.born.length); return (fold(p.name) === n || (n.length > 3 && fold(p.name).split(' ').some((w) => w === n))) && (!k || born.slice(0, k) === p.born.slice(0, k)); }); };
// қазақ әрпінсіз жазылса да табылады: «акерке» → «Ақерке»
const LIKE: Record<string, string> = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' };
export const plain = (s: string) => fold(s).replace(/[әғқңөұүһіё]/g, (c) => LIKE[c]);
export function findPeople(g: Graph, text: string): P[] {
  const q = plain(text); if (!q) return [];
  const rank = (p: P) => { const n = plain(nameOf(g, p.id)); return n.startsWith(q) ? 0 : n.split(' ').some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : plain(g.rel.get(p.id)!.label).startsWith(q) ? 3 : 9; };
  return g.list.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 9 && g.rel.get(x.p.id)!.side !== 'other').sort((a, b) => a.r - b.r || g.rel.get(a.p.id)!.steps.length - g.rel.get(b.p.id)!.steps.length).map((x) => x.p);
}
// баланың өз ұрпағы оның ата-анасы бола алмайды
export function isAncestor(g: Graph, who: string, of: string): boolean { const seen = new Set<string>(), go = (id: string): boolean => { if (!id || seen.has(id)) return false; seen.add(id); const p = g.byId.get(id); return !!p && (p.father === who || p.mother === who || go(p.father) || go(p.mother)); }; return go(of); }

export interface Draft { name: string; sex: Person['sex']; born: string; died?: string; dead: boolean; call: string }
// Бір ғана жазу: адам мен оның байланыстары бірге сақталады. existing берілсе, жаңа адам ашылмайды, бар адам байланысады.
export function addRelative(baseId: string, link: Link, d: Draft, o: { existing?: string; other?: string } = {}): { id: string; error: string } {
  const g = build(people()), base = g.byId.get(baseId), put = new Map<string, Person>(), cur = (id: string) => put.get(id) ?? raw(id), fail = (error: string) => ({ id: '', error });
  if (!base && link !== 'other') return fail('Негізгі адам табылмады.');
  const slot = link === 'father' || link === 'mother' ? link : null, at = slot ? cur(baseId)[slot] : '', taken = at && g.byId.get(at);
  if (taken && (taken.name.trim() || o.existing)) return fail(`${slot === 'father' ? 'Әкесі' : 'Анасы'} жазылған: ${nameOf(g, taken.id)}.`);
  const id = o.existing ?? (taken ? taken.id : store.newId('person')), mine: Person = o.existing || taken ? { ...cur(id) } : { ...DEFAULTS.person, created: Date.now() };
  if (o.existing && o.existing === baseId) return fail('Адамды өзіне байланыстыруға болмайды.');
  if (!o.existing) Object.assign(mine, { name: d.name.trim(), sex: d.sex, born: d.born, died: d.dead ? d.died ?? '' : '', dead: d.dead, call: d.call.trim() });
  else if (!mine.sex) mine.sex = d.sex;
  const wrong = (parent: string, child: string) => parent === child || isAncestor(g, child, parent);
  if (slot) {
    if (wrong(id, baseId)) return fail('Бұл адам оның ұрпағы болып тұр, ата-анасы бола алмайды.');
    if (o.existing && mine.sex && mine.sex !== SEX[slot]) return fail(slot === 'father' ? 'Бұл адам әйел деп белгіленген.' : 'Бұл адам ер деп белгіленген.');
    mine.sex = SEX[slot]; const b = cur(baseId), two = slot === 'father' ? 'mother' : 'father';
    put.set(baseId, { ...b, [slot]: id });
    // ата-анасының екіншісі ортақ бауырларға да осы ата-ана жазылады
    if (b[two]) for (const s of g.sibs(baseId)) if (s[two] === b[two] && !g.byId.has(s[slot]) && s.id !== id && !wrong(id, s.id)) put.set(s.id, { ...cur(s.id), [slot]: id });
  } else if (['aga', 'ini', 'apke', 'qaryn', 'bro', 'sis'].includes(link)) {
    const b = cur(baseId); let father = g.byId.has(b.father) ? b.father : '', mother = g.byId.has(b.mother) ? b.mother : '';
    // ата-анасы әлі жазылмаса, бауырларды қосып тұратын бос орын ашылады; аты кейін толтырылады
    if (!father && !mother) { father = (o.existing && (g.byId.has(mine.father) ? mine.father : '')) || store.newId('person'); if (!g.byId.has(father)) put.set(father, { ...DEFAULTS.person, sex: 'm', created: Date.now() }); put.set(baseId, { ...b, father }); }
    for (const [k, v] of [['father', father], ['mother', mother]] as const) { if (!v) continue; if (g.byId.has(mine[k]) && mine[k] !== v) return fail(`Бұл адамның ${k === 'father' ? 'әкесі' : 'анасы'} басқа: ${nameOf(g, mine[k])}.`); if (wrong(v, id)) return fail('Бұл байланыс шежірені тұйықтап қояды.'); mine[k] = v; }
    if (link !== 'bro' && link !== 'sis') mine.than = { id: baseId, older: link === 'aga' || link === 'apke' };
  } else if (link === 'son' || link === 'daughter') {
    const k = base!.sex === 'f' ? 'mother' : 'father', two = k === 'father' ? 'mother' : 'father';
    if (wrong(baseId, id)) return fail('Бұл адам оның ата-бабасы болып тұр, баласы бола алмайды.');
    if (g.byId.has(mine[k]) && mine[k] !== baseId) return fail(`Бұл адамның ${k === 'father' ? 'әкесі' : 'анасы'} жазылған: ${nameOf(g, mine[k])}.`);
    mine[k] = baseId; if (o.other && !g.byId.has(mine[two]) && !wrong(o.other, id)) mine[two] = o.other;
  } else if (link === 'spouse') { if (!mine.spouses.includes(baseId)) mine.spouses = [...mine.spouses, baseId]; }
  put.set(id, mine); store.putMany('person', [...put]);
  return { id, error: '' };
}
// «Ата», «Көке», «Нағашы» үшін аралық ата-ана керек: жоқ болса, аты бос орын ашылады
export function ensureParent(id: string, slot: 'father' | 'mother'): string {
  const p = raw(id); if (p[slot] && store.get(p[slot])) return p[slot];
  const r = addRelative(id, slot, { name: '', sex: SEX[slot], born: '', dead: false, call: '' }); return r.id;
}
// жұбайы бар, бірақ екінші ата-анасы жазылмаған балалары: «бұл кісі олардың анасы (әкесі) ме?» деп сұрау үшін
export function orphansOf(g: Graph, parent: string, mate: string): P[] {
  const a = g.byId.get(parent), slot = a?.sex === 'm' ? 'mother' : a?.sex === 'f' ? 'father' : null; if (!slot) return [];
  const b = g.byId.get(mate); if (b && b.sex && b.sex !== SEX[slot]) return [];
  return g.kids(parent).filter((k) => k[slot === 'mother' ? 'father' : 'mother'] === parent && !g.byId.has(k[slot]) && k.id !== mate && !isAncestor(g, k.id, mate));
}
export function adopt(parent: string, mate: string) {
  const g = build(people()), slot = g.byId.get(parent)?.sex === 'm' ? 'mother' : 'father', m = raw(mate);
  store.putMany('person', [...orphansOf(g, parent, mate).map((k) => [k.id, { ...raw(k.id), [slot]: mate }] as [string, Person]), ...(m.sex ? [] : [[mate, { ...m, sex: SEX[slot] }] as [string, Person]])]);
}
export function unlink(a: string, b: string) {
  const x = raw(a), y = raw(b), rows: [string, Person][] = [];
  if (x.father === b || x.mother === b || x.spouses.includes(b)) rows.push([a, { ...x, father: x.father === b ? '' : x.father, mother: x.mother === b ? '' : x.mother, spouses: x.spouses.filter((s) => s !== b) }]);
  if (y.father === a || y.mother === a || y.spouses.includes(a)) rows.push([b, { ...y, father: y.father === a ? '' : y.father, mother: y.mother === a ? '' : y.mother, spouses: y.spouses.filter((s) => s !== a) }]);
  store.putMany('person', rows);
}
// өшірсе, менен байланысы үзілетін адамдар
export const lostWithout = (g: Graph, id: string) => { const h = build(g.list.filter((p) => p.id !== id)); return g.list.filter((p) => p.id !== id && g.rel.get(p.id)!.side !== 'other' && h.rel.get(p.id)?.side === 'other').length; };
