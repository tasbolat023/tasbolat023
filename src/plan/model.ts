// Стратегияның ортақ логикасы. Доска да, карта да осы функцияларды пайдаланады.
import type { SItem } from '../lib/types';
import { addDays, diffDays, isDate, parse, iso, daysInMonth } from '../lib/dates';
import { fold } from '../reflect/themes';

export type S = SItem & { id: string };
export const YEARS = ['y1', 'y2', 'y3', 'y4', 'y5'];
export const PLACES: [string, string][] = [['mission', 'Миссия'], ['a', 'А нүктесі'], ['b', 'Б нүктесі'], ['y1', '1-жыл'], ['y2', '2-жыл'], ['y3', '3-жыл'], ['y4', '4-жыл'], ['y5', '5-жыл'], ['road', 'Жол карталары'], ['base', 'Қағидалар'], ['none', 'Жылсыз']];
export const placeName = (p: string) => PLACES.find((x) => x[0] === p)?.[1] ?? p;
export const ASKS: [string, string][] = [['be', 'Кем я хочу стать?'], ['have', 'Что я хочу иметь?'], ['do', 'Чем я хочу заниматься?']];
// Тармақ пен сұрақтың өзі қойған атауы және жойылған тармақтар. Атаулар PLACES мен ASKS ішінде жаңарады, сондықтан доска, карта, редактор бәрі бірдей көреді.
const FIRST = Object.fromEntries([...PLACES, ...ASKS]) as Record<string, string>;
let hidden: string[] = [];
export const firstName = (k: string) => FIRST[k] ?? k;
export function setPlan(s?: { names?: Record<string, string>; hide?: string[] } | null) {
  hidden = s?.hide ?? [];
  for (const l of [PLACES, ASKS]) for (const x of l) { const n = s?.names?.[x[0]]; x[1] = (typeof n === 'string' && n.trim()) || FIRST[x[0]]; }
}
// жойылған тармаққа карточка қайта түссе (импорт, басқа құрылғы), ол жасырын қалмайды
export const seen = (all: S[], p: string) => !hidden.includes(p) || all.some((x) => inPlace(x, p));
export const placesSeen = (all: S[]) => PLACES.filter(([p]) => seen(all, p));
export const STATE: [string, string][] = [['', 'Белгіленбеген'], ['todo', 'Басталмаған'], ['progress', 'Орындалуда'], ['done', 'Орындалды'], ['stopped', 'Тоқтатылды']];
export const STATE_COLOR: Record<string, string> = { '': 'var(--line)', todo: 'var(--mute)', progress: 'var(--accent)', done: 'var(--ok)', stopped: 'var(--bad)' };
export const ITYPES: [string, string][] = [['', 'Белгіленбеген'], ['goal', 'Мақсат'], ['result', 'Нәтиже'], ['metric', 'Көрсеткіш'], ['project', 'Жоба'], ['skill', 'Дағды'], ['step', 'Әрекет'], ['dream', 'Арман']];
export const QUESTIONS: Record<string, string[]> = {
  mission: ['Менің өмірдегі миссиям қандай?', 'Мен не үшін өмір сүріп жатырмын?', 'Мен қандай адам болғым келеді?', 'Қандай құндылықтармен өмір сүргім келеді?', 'Қандай із қалдырғым келеді?', 'Менің өмірімнің негізгі бағыттары қандай?'],
  a: ['Қазіргі уақытта мен кіммін?', 'Қандай қасиеттерім бар?', 'Қандай білімім бар?', 'Қандай дағдыларым бар?', 'Қаржылық жағдайым қандай?', 'Денсаулығым қандай?', 'Қандай жетістіктерім бар?', 'Қандай әлсіз тұстарым бар?', 'Қандай проблемаларым бар?', 'Қандай мүмкіндіктерім бар?', 'Қандай ресурстарым бар?', 'Қандай нәрселерді өзгертуім керек?'],
};
export const REVIEW: string[] = ['Менің қазіргі бағытым өзгерді ме?', 'Бастапқы миссиям өзекті ме?', 'Қай мақсаттарға жақындадым?', 'Қандай мақсаттар орындалмады?', 'Қандай мақсаттарды өзгерту керек?', 'Қандай жаңа мүмкіндіктер пайда болды?', 'Қандай мақсаттардан бас тарту керек?', 'Қазіргі жағдайым мен Б нүктесінің арасында қандай айырмашылық бар?'];
// сұраққа берілген жауап та кәдімгі карточка; id тұрақты, сондықтан екі құрылғыда қайталанбайды
export const qid = (place: string, i: number | string) => `sitem:q:${place}:${i}`;
export const YEAR_END = 'Жыл соңындағы күтілетін нәтиже';
export const shown = (all: S[]) => all.filter((x) => !x.id.startsWith('sitem:q:') || x.desc.trim() || x.title.trim() === '');

// ── уақыт ──
export function addYears(s: string, n: number) { const { y, m, d } = parse(s); return iso(y + n, m, Math.min(d, daysInMonth(y + n, m))); }
export interface Year { id: string; n: number; from: string; to: string }
// әр жылдың мерзімі: әдепкіде бастау күнінен дәл 1, 2 … 5 жыл; қолмен қойылған күн (ends) басым
export function yearsOf(start: string, ends: string[] = []): Year[] {
  let from = start;
  return YEARS.map((id, i) => {
    const e = ends[i] ?? '', ok = isDate(e) && e > from && (i === 4 || e < addYears(start, i + 2)), y = { id, n: i + 1, from, to: ok ? e : addYears(start, i + 1) };
    from = addDays(y.to, 1); return y;
  });
}
export function clock(start: string, today: string, ends: string[] = []) {
  const years = yearsOf(start, ends), end = years[4].to, left = Math.max(0, diffDays(today, end)), all = diffDays(start, end);
  const now = today < start ? 0 : today > end ? 6 : years.find((y) => today <= y.to)!.n;
  return { start, end, years, now, left, pct: Math.min(100, Math.max(0, (diffDays(start, today) / all) * 100)) };
}
export const leftText = (days: number) => { const y = Math.floor((days + 1) / 365.25), m = Math.max(0, Math.floor((days - y * 365.25) / 30.44)); return [y && `${y} жыл`, m && `${m} ай`, !y && !m && `${days} күн`].filter(Boolean).join(' '); };

// ── орын мен иерархия ──
export const inPlace = (x: S, p: string) => (p === 'none' ? !x.places.length : x.places.includes(p));
export const placesOf = (x: S) => (x.places.length ? x.places : ['none']);
export const sorted = <T extends S>(l: T[]) => [...l].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
export function childrenOf(all: S[]) { const m = new Map<string, S[]>(); for (const x of sorted(all)) if (x.parentId) { const l = m.get(x.parentId); if (l) l.push(x); else m.set(x.parentId, [x]); } return m; }
export function descendants(all: S[], id: string): S[] {
  const kids = childrenOf(all), out: S[] = [], seen = new Set([id]);
  const walk = (p: string) => (kids.get(p) ?? []).forEach((c) => { if (!seen.has(c.id)) { seen.add(c.id); out.push(c); walk(c.id); } });
  walk(id); return out;
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
export const swap = (l: string[], from: string, to: string) => {
  const rest = l.filter((x) => x !== from && x !== to);
  return to === 'none' || !to ? rest : l.includes(from) ? [...new Set(l.map((x) => (x === from ? to : x)))] : [...rest, to];
};
export type Patch = [string, Partial<SItem>];
// карточканы бір жерден екінші жерге: сол жерде бірге тұрған тармақтары да көшеді
export function movePlace(all: S[], id: string, from: string, to: string): Patch[] {
  const x = all.find((y) => y.id === id); if (!x || from === to) return [];
  return [x, ...descendants(all, id).filter((c) => same(c.places, x.places))].map((c) => [c.id, { places: swap(c.places, from, to), dx: 0, dy: 0 }]);
}
export const canParent = (all: S[], id: string, parent: string) => id !== parent && !descendants(all, id).some((x) => x.id === parent);
export function setParent(all: S[], id: string, parent: string | null, from = '', to = ''): Patch[] {
  const x = all.find((y) => y.id === id); if (!x || (parent && !canParent(all, id, parent))) return [];
  const p = parent ? all.find((y) => y.id === parent) : undefined;
  const moves = p && from && to && !inPlace(x, to) ? movePlace(all, id, from, to) : [];
  const own = moves.find(([i]) => i === id)?.[1] ?? {};
  return [[id, { ...own, parentId: parent, dx: 0, dy: 0 }], ...moves.filter(([i]) => i !== id)];
}
// жылдар мен Б нүктесі үш сұраққа бөлінеді
export const SPLIT = ['b', ...YEARS];
export const askOf = (x: S) => (ASKS.some((a) => a[0] === x.ask) ? x.ask : 'none');
export const asksIn = (l: S[]): [string, string][] => [...ASKS, ...(l.some((x) => askOf(x) === 'none') ? [['none', 'Сұраққа бөлінбеген'] as [string, string]] : [])];
// сұрағын ауыстырғанда сол жердегі тармақтары да ілеседі
export function moveAsk(all: S[], id: string, to: string): Patch[] {
  const x = all.find((y) => y.id === id), ask = to === 'none' ? '' : to; if (!x || x.ask === ask) return [];
  return [x, ...descendants(all, id).filter((c) => c.ask === x.ask && same(c.places, x.places))].map((c) => [c.id, { ask }]);
}
export const topsIn = (all: S[], p: string) => { const byId = new Map(all.map((x) => [x.id, x])); return sorted(all.filter((x) => inPlace(x, p))).filter((x) => { const q = x.parentId ? byId.get(x.parentId) : undefined; return !q || !inPlace(q, p); }); };
export function join(...l: Patch[][]): Patch[] { const m = new Map<string, Partial<SItem>>(); for (const [i, p] of l.flat()) m.set(i, { ...m.get(i), ...p }); return [...m]; }
// index орнына тұратындай рет нөмірі
export function orderAt(list: S[], index: number) {
  const a = list[index - 1]?.order, b = list[index]?.order;
  return a === undefined ? (b ?? 1) - 1 : b === undefined ? a + 1 : (a + b) / 2;
}

// ── доска бағандары ──
export type Group = 'place' | 'ask' | 'area' | 'status';
export const GROUPS: [Group, string][] = [['place', 'Жылдар'], ['ask', '3 сұрақ'], ['area', 'Бағыттар'], ['status', 'Күйі']];
export function columnsOf(group: Group, areas: string[], all?: S[]): [string, string][] {
  if (group === 'place') return all ? placesSeen(all) : PLACES;
  if (group === 'ask') return [...ASKS, ['none', 'Сұрақсыз']];
  if (group === 'status') return STATE.map(([k, l]) => [k || 'none', l]);
  return [...areas.map((a) => [a, a] as [string, string]), ['none', 'Бағытсыз']];
}
export const inColumn = (x: S, group: Group, col: string) => group === 'place' ? inPlace(x, col) : group === 'area' ? (col === 'none' ? !x.areas.length : x.areas.includes(col)) : (x[group] || 'none') === col;
export function moveColumn(all: S[], id: string, group: Group, from: string, to: string): Patch[] {
  const x = all.find((y) => y.id === id); if (!x || from === to) return [];
  if (group === 'place') return movePlace(all, id, from, to);
  return [[id, group === 'area' ? { areas: swap(x.areas, from, to) } : { [group]: to === 'none' ? '' : to }]];
}
export const NOFILTER = { q: '', place: '', ask: '', area: '', status: '' };
export function passes(x: S, f: typeof NOFILTER) {
  const words = fold(f.q).split(/\s+/).filter(Boolean), t = words.length ? fold([x.title, x.desc, x.result, x.note, ...x.areas].join(' ')) : '';
  return words.every((w) => t.includes(w)) && (!f.place || inPlace(x, f.place)) && (!f.ask || x.ask === f.ask) && (!f.area || x.areas.includes(f.area)) && (!f.status || (x.status || 'none') === f.status);
}

// ── қайталану, күні сәйкес еместер ──
const bare = (t: string) => fold(t).replace(/20\d\d/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function twins(all: S[]): S[][] {
  const m = new Map<string, S[]>();
  for (const x of sorted(all)) { const k = bare(x.title); if (k.length > 12 && !x.id.startsWith('sitem:q:')) m.set(k, [...(m.get(k) ?? []), x]); }
  // бір жылдың ішіндегі тоқсандық мақсаттар қайталану емес
  return [...m.values()].filter((l) => l.length > 1 && new Set(l.map((x) => placesOf(x).join())).size === l.length);
}
// бір мақсатқа біріктіру: ештеңе жоғалмайды, қалғандарының мәтіні жазбаға түседі, өздері себетке кетеді
export function merge(all: S[], ids: string[]): { patches: Patch[]; gone: string[] } {
  const l = ids.map((i) => all.find((x) => x.id === i)!).filter(Boolean), [keep, ...rest] = l;
  if (!keep || !rest.length) return { patches: [], gone: [] };
  const gone = rest.map((x) => x.id), uniq = (a: string[]) => [...new Set(a)];
  const places = uniq(l.flatMap((x) => x.places));
  const text = rest.map((x) => [`• ${x.title}`, x.due && `Мерзімі: ${x.due}`, x.status && `Күйі: ${STATE.find((s) => s[0] === x.status)?.[1]}`, x.desc.trim() !== keep.desc.trim() && x.desc.trim(), x.result.trim() && `Нәтиже: ${x.result.trim()}`, x.note.trim()].filter(Boolean).join('\n')).join('\n\n');
  const own: Partial<SItem> = { places: PLACES.map((p) => p[0]).filter((p) => places.includes(p)), areas: uniq(l.flatMap((x) => x.areas)), links: uniq(l.flatMap((x) => x.links)).filter((i) => !ids.includes(i)), due: l.map((x) => x.due).filter(Boolean).sort().pop() ?? '', note: [keep.note.trim(), 'Біріктірілген карточкалар:\n' + text].filter(Boolean).join('\n\n') };
  const others = all.filter((x) => !ids.includes(x.id) && ((x.parentId && gone.includes(x.parentId)) || x.links.some((i) => gone.includes(i))));
  return { gone, patches: [[keep.id, own], ...others.map((x): Patch => [x.id, { parentId: x.parentId && gone.includes(x.parentId) ? keep.id : x.parentId, links: uniq(x.links.map((i) => (gone.includes(i) ? keep.id : i))) }])] };
}
export function wrongDates(all: S[], start: string, ends: string[] = []) {
  const years = yearsOf(start, ends);
  return all.filter((x) => isDate(x.due) && x.places.some((p) => YEARS.includes(p)) && !x.places.some((p) => { const y = years.find((q) => q.id === p); return y && x.due >= y.from && x.due <= addDays(y.to, 7); }));
}

// ── карта ──
export interface MNode { key: string; id: string; place: string; kind: 'root' | 'place' | 'ask' | 'item'; ask: string; fold: boolean; text: string[]; w: number; h: number; x: number; y: number; side: 1 | -1; parent: string; count: number; open: boolean; status: string; ghost: boolean }
const W = 190, GAPX = 56, GAPY = 12;
// бас әріптер мен эмодзи кеңірек, сондықтан ені салмақпен есептеледі
const wide = (t: string) => [...t].reduce((n, c) => n + (c !== c.toLowerCase() ? 1.32 : /\p{Extended_Pictographic}/u.test(c) && !/\d/.test(c) ? 2 : 1), 0);
export function wrap(t: string, n = 24, max = 4) {
  const out: string[] = [];
  for (let w of t.replace(/\s+/g, ' ').trim().split(' ')) {
    while (wide(w) > n) { let k = [...w].length - 1; while (k > 1 && wide([...w].slice(0, k).join('')) > n) k--; out.push([...w].slice(0, k).join('')); w = [...w].slice(k).join(''); }
    const last = out[out.length - 1];
    if (last !== undefined && wide(last) + 1 + wide(w) <= n) out[out.length - 1] = last ? last + ' ' + w : w; else out.push(w);
  }
  return out.length > max ? [...out.slice(0, max - 1), out[max - 1].slice(0, n - 1) + '…'] : out;
}
const LEFT = ['mission', 'a', 'b', 'road', 'base', 'none'];
export const faceTitle = (x: SItem & { id?: string }) => (x.id?.startsWith('sitem:q:') && x.desc.trim() ? x.desc.trim() : x.title.trim()) || 'Атаусыз';
// Ортасында миссия, одан жылдар (мерзімімен), жылдан үш сұрақ, сұрақтан мақсаттар шығады.
// Карточка басқа жерде де тұрса, сол жерде де көрінеді (ghost): бәрі бір объект.
// open: ашық тармақтар; сұрақтар әдепкіде ашық, сондықтан олар үшін «жабық» белгісі сақталады.
export function layout(all: S[], open: Set<string>, ends: Record<string, string> = {}): MNode[] {
  const kids = childrenOf(all), out: MNode[] = [], blank = { ask: '', x: 0, y: 0, status: '', ghost: false, fold: true };
  const mission = topsIn(all, 'mission')[0], words = mission ? wrap(faceTitle(mission), 20, 3) : [];
  out.push({ ...blank, key: 'root', id: 'root', place: 'mission', kind: 'root', text: ['МИССИЯ', ...words], w: 164, h: 42 + words.length * 17, side: 1, parent: '', count: 0, open: true });
  type T = { n: MNode; kids: T[]; size: number; dx: number; dy: number };
  const item = (x: S, p: string, side: 1 | -1, parent: string, seen: Set<string>): T => {
    const key = `${p}|${x.id}`, sub = (kids.get(x.id) ?? []).filter((c) => inPlace(c, p) && !seen.has(c.id)), isOpen = open.has(key), text = wrap(faceTitle(x)), ghost = placesOf(x)[0] !== p;
    const n: MNode = { ...blank, key, id: x.id, place: p, kind: 'item', ask: x.ask, text, w: W, h: text.length * 17 + 16, side, parent, count: sub.length, open: isOpen, status: x.status, ghost, fold: sub.length > 0 };
    const next = new Set(seen).add(x.id), list = isOpen ? sub.map((c) => item(c, p, side, key, next)) : [];
    return size({ n, kids: list, size: 0, dx: ghost ? 0 : x.dx, dy: ghost ? 0 : x.dy });
  };
  const size = (t: T): T => { t.size = Math.max(t.n.h, t.kids.reduce((s, k) => s + k.size + GAPY, -GAPY)); return t; };
  const place = (t: T, x: number, top: number, dx: number, dy: number) => {
    dx += t.dx; dy += t.dy;
    t.n.x = x + dx; t.n.y = top + t.size / 2 + dy; out.push(t.n);
    let y = top + (t.size - t.kids.reduce((s, k) => s + k.size + GAPY, -GAPY)) / 2;
    for (const k of t.kids) { place(k, x + t.n.side * (t.n.w / 2 + (t.n.kind === 'item' ? GAPX : 40) + k.n.w / 2), y, dx, dy); y += k.size + GAPY; }
  };
  for (const side of [-1, 1] as const) {
    const branches = placesSeen(all).map((p) => p[0]).filter((p) => (side === -1 ? LEFT.includes(p) : YEARS.includes(p))).flatMap((p) => {
      const top = topsIn(all, p), total = all.filter((x) => inPlace(x, p)).length; if (p === 'none' && !total) return [];
      const key = 'p:' + p, isOpen = open.has(key), split = SPLIT.includes(p);
      const asks = () => asksIn(top).map(([a, label]) => {
        const l = top.filter((x) => askOf(x) === a), k = `${p}?${a}`, on = !open.has(k);
        return size({ n: { ...blank, key: k, id: k, place: p, kind: 'ask', ask: a, text: wrap(label, 18), w: 146, h: wrap(label, 18).length * 17 + 14, side, parent: key, count: l.length, open: on, fold: l.length > 0 }, kids: on ? l.map((x) => item(x, p, side, k, new Set())) : [], size: 0, dx: 0, dy: 0 });
      });
      const text = [...wrap(placeName(p), 14, 3), ...(ends[p] ? [ends[p]] : [])];
      return [size({ n: { ...blank, key, id: key, place: p, kind: 'place', text, w: 146, h: text.length * 17 + 20, side, parent: 'root', count: total, open: isOpen, fold: total > 0 || split }, kids: !isOpen ? [] : split ? asks() : top.map((x) => item(x, p, side, key, new Set())), size: 0, dx: 0, dy: 0 })];
    });
    let y = -branches.reduce((s, b) => s + b.size + 26, -26) / 2;
    for (const b of branches) { place(b, side * 180, y, 0, 0); y += b.size + 26; }
  }
  return out;
}
