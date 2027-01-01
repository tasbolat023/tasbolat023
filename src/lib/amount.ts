// Әдеттің саны: күніне қанша жасалды (минут, рет, бет, км). Галочка бұрынғыдай, саны оған қосымша.
import { addDays, diffDays } from './dates';
import { periodOf } from './period';

export type Amounts = Map<string, number>; // орындалған күн -> саны; 0 = саны жазылмаған
export const AMOUNT_UNITS = ['мин', 'рет', 'бет', 'км'];
type H = { title: string; negative?: boolean; unit?: string; base?: number };
// турник: резинкамен бе, резинкасыз ба — күн сайын алдымен таңдалады
export type Band = '' | 'band' | 'free';
export const BANDS: [Exclude<Band, ''>, string][] = [['band', 'Резинкамен'], ['free', 'Резинкасыз']];
export const bandName = (b?: string) => BANDS.find((x) => x[0] === b)?.[1] ?? '';
export const hasBand = (h: H) => !h.negative && !!unitOf(h) && /турник|подтяг|тартыл/i.test(h.title);
const REPS = /турник|подтяг|тартыл|присед|отжим/i, TIME = /дорожк|(^|[^а-яё])бег|пробеж|жүгір|ағылшын|английск|english|мысленн\S*\s+проработк|ментал\S*\s+проработк/i, READ = /кітап|книг|чтени|читат/i, MIN = /(\d{1,3})\s*(?:мин|min)/i;
export const autoUnit = (h: H) => (h.negative ? '' : REPS.test(h.title) ? 'рет' : TIME.test(h.title) ? 'мин' : READ.test(h.title) ? (MIN.test(h.title) ? 'мин' : 'бет') : '');
export const unitOf = (h: H) => (h.unit === 'off' ? '' : h.unit || autoUnit(h));
// ең азы: өзі қойған сан, болмаса атауындағы сан («7 минут …», «Турник 10 …»)
export const baseOf = (h: H) => { if (!unitOf(h)) return 0; if (h.base && h.base > 0) return h.base; return unitOf(h) === 'мин' ? Number(h.title.match(MIN)?.[1] ?? 0) : REPS.test(h.title) || unitOf(h) === 'бет' ? Number(h.title.match(/(\d{1,3})/)?.[1] ?? 0) : 0; };
export const clean = (v: unknown) => { const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 100) / 100 : 0; };
export const show = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

const MORE: Record<string, number[]> = { мин: [10, 15, 30, 60, 5], рет: [10, 15, 20, 30], бет: [5, 10, 20, 30], км: [1, 3, 5, 10] };
// дайын түймелер: ең азы, соңғы рет жазылғандары, одан кейін әдепкі сандар
export function presets(h: H, a: Amounts, now = 0) {
  const recent = [...a].filter(([, n]) => n > 0).sort((x, y) => y[0].localeCompare(x[0])).map(([, n]) => n);
  return [...new Set([now, baseOf(h), ...recent.slice(0, 30), ...(MORE[unitOf(h)] ?? [])].filter((n) => n > 0))].slice(0, 6).sort((x, y) => x - y);
}
export function sum(a: Amounts, from = '', to = '9999') {
  let total = 0, days = 0, blank = 0, best = 0, bestDay = '';
  for (const [d, n] of a) if (d >= from && d <= to) { if (n > 0) { total += n; days++; if (n > best || (n === best && d > bestDay)) { best = n; bestDay = d; } } else blank++; }
  total = Math.round(total * 100) / 100;
  return { total, days, blank, best, bestDay, avg: days ? Math.round((total / days) * 10) / 10 : 0 };
}
// аяқталмаған апта өткен аптаның дәл сонша күнімен салыстырылады
export function weekChange(a: Amounts, today: string) {
  const w = periodOf('w', today), n = diffDays(w.from, today), now = sum(a, w.from, today), prev = sum(a, addDays(w.from, -7), addDays(w.from, n - 7));
  return { now: now.total, before: prev.total, known: prev.days > 0 && now.days > 0 && !prev.blank && !now.blank, diff: Math.round((now.total - prev.total) * 100) / 100 };
}
