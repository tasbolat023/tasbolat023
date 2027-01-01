// Күннің саны неден құралды: турник пен отжимание — подходпен, ағылшын — бағыт бойынша минутпен.
// Mark.parts мәтіні: «түрі:саны» үтірмен. Турникте r = резинкамен, бос = резинкасыз. Mark.amount әрқашан осының қосындысы.
import { clean, show, unitOf } from './amount';
export interface Part { k: string; n: number }
export type PartKind = '' | 'bar' | 'sets' | 'en';
type H = { title: string; negative?: boolean; unit?: string; base?: number };
export const SKILL: [string, string, string][] = [['listening', 'Listening', 'Тыңдау'], ['speaking', 'Speaking', 'Сөйлеу'], ['reading', 'Reading', 'Оқу'], ['writing', 'Writing', 'Жазу'], ['grammar', 'Grammar', 'Грамматика'], ['vocabulary', 'Vocabulary', 'Сөздік қор'], ['pronunciation', 'Pronunciation', 'Айтылым'], ['practice', 'Practice', 'Тәжірибе']];
export const skillName = (k: string) => SKILL.find((x) => x[0] === k)?.[1] ?? k;
export const partKind = (h: H): PartKind => { const u = unitOf(h); return u === 'рет' ? (/турник|подтяг|тартыл/i.test(h.title) ? 'bar' : 'sets') : u === 'мин' && /ағылшын|английск|english/i.test(h.title) ? 'en' : ''; };
export const readParts = (s?: string): Part[] => (s ?? '').split(',').map((x) => { const i = x.indexOf(':'); return { k: i < 0 ? '' : x.slice(0, i).trim(), n: i < 0 ? 0 : clean(x.slice(i + 1)) }; }).filter((x) => x.n > 0);
export const writeParts = (p: Part[]) => p.filter((x) => x.n > 0).map((x) => `${x.k}:${x.n}`).join(',');
export const partsTotal = (p: Part[]) => Math.round(p.reduce((a, x) => a + x.n, 0) * 100) / 100;
export const byPart = (p: Part[]) => { const m = new Map<string, { n: number; count: number; best: number }>(); for (const x of p) { const y = m.get(x.k) ?? { n: 0, count: 0, best: 0 }; m.set(x.k, { n: Math.round((y.n + x.n) * 100) / 100, count: y.count + 1, best: Math.max(y.best, x.n) }); } return m; };
// бір күннің толық мәтіні
export function partsText(kind: PartKind, p: Part[]) {
  if (!kind || !p.length) return '';
  if (kind === 'en') return [...byPart(p)].map(([k, x]) => `${skillName(k)} ${show(x.n)} мин`).join(', ');
  return `${p.length} подход: ${p.map((x) => show(x.n) + (kind === 'bar' ? (x.k === 'r' ? ' резинкамен' : ' резинкасыз') : '')).join(', ')}`;
}
// кезеңнің қысқа қорытындысы
export function partsSum(kind: PartKind, p: Part[]) {
  if (!kind || !p.length) return '';
  const m = byPart(p); if (kind === 'en') return [...m].sort((a, b) => b[1].n - a[1].n).map(([k, x]) => `${skillName(k)} ${show(x.n)} мин`).join(', ');
  return [kind === 'bar' && m.has('') && `резинкасыз ${show(m.get('')!.n)}`, kind === 'bar' && m.has('r') && `резинкамен ${show(m.get('r')!.n)}`, `${p.length} подход`].filter(Boolean).join(' · ');
}
