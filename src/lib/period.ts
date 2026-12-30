// Талдау кезеңі: апта (дс–жс), ай, тоқсан, жыл не еркін аралық. Барлығы [from, to] күндері.
import { MONTHS, addDays, addMonths, diffDays, shortDate } from './dates';

export type Unit = 'w' | 'm' | 'q' | 'y' | 'c';
export interface Period { unit: Unit; from: string; to: string }
export const UNIT_NAME: Record<Unit, string> = { w: 'апта', m: 'ай', q: 'тоқсан', y: 'жыл', c: 'кезең' };
const STEP = { m: 1, q: 3, y: 12 } as const;
const pad = (n: number) => String(n).padStart(2, '0');

export function periodOf(unit: Unit, date: string, to = date): Period {
  if (unit === 'c') return date <= to ? { unit, from: date, to } : { unit, from: to, to: date };
  if (unit === 'w') {
    const from = addDays(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7));
    return { unit, from, to: addDays(from, 6) };
  }
  const y = date.slice(0, 4), m = +date.slice(5, 7);
  const first = unit === 'y' ? 1 : unit === 'q' ? Math.floor((m - 1) / 3) * 3 + 1 : m;
  const from = `${y}-${pad(first)}-01`;
  return { unit, from, to: addDays(addMonths(from, STEP[unit]), -1) };
}
export function shiftPeriod(p: Period, n: number): Period {
  if (p.unit === 'w') return periodOf('w', addDays(p.from, 7 * n));
  if (p.unit === 'c') { const len = diffDays(p.from, p.to) + 1; return { unit: 'c', from: addDays(p.from, len * n), to: addDays(p.to, len * n) }; }
  return periodOf(p.unit, addMonths(p.from, STEP[p.unit] * n));
}
export function periodLabel(p: Period): string {
  const y = p.from.slice(0, 4), m = +p.from.slice(5, 7);
  if (p.unit === 'y') return `${y} жыл`;
  if (p.unit === 'q') return `${Math.ceil(m / 3)}-тоқсан ${y}`;
  if (p.unit === 'm') return `${MONTHS[m - 1]} ${y}`;
  return `${shortDate(p.from)} – ${shortDate(p.to)}`;
}
export function shortLabel(p: Period): string {
  const m = +p.from.slice(5, 7), yy = p.from.slice(2, 4);
  if (p.unit === 'y') return p.from.slice(0, 4);
  if (p.unit === 'q') return `Q${Math.ceil(m / 3)} ${yy}`;
  if (p.unit === 'm') return MONTHS[m - 1].slice(0, 3);
  return `${p.from.slice(8)}.${p.from.slice(5, 7)}`;
}

// Күн сайын өсетін сома: ағымдағы және өткен кезең. Болашақ күндер бос.
export function cumulative(rows: { date: string; amount: number }[], p: Period, prev: Period, today: string) {
  const day = new Map<string, number>();
  for (const t of rows) day.set(t.date, (day.get(t.date) ?? 0) + Math.round(t.amount * 100));
  const len = diffDays(p.from, p.to) + 1, plen = diffDays(prev.from, prev.to) + 1;
  const points: { i: number; date: string; now: number | null; before: number | null }[] = [];
  let a = 0, b = 0;
  for (let i = 0; i < Math.max(len, plen); i++) {
    const d = addDays(p.from, i), e = addDays(prev.from, i);
    if (i < len && d <= today) a += day.get(d) ?? 0;
    if (i < plen) b += day.get(e) ?? 0;
    points.push({ i: i + 1, date: d, now: i < len && d <= today ? a / 100 : null, before: i < plen ? b / 100 : null });
  }
  // аяқталмаған кезең өткеннің дәл сондай күн санымен салыстырылады
  const elapsed = today >= p.from && today < p.to ? diffDays(p.from, today) + 1 : 0;
  const before = elapsed ? (points[Math.min(elapsed, plen) - 1]?.before ?? 0) : b / 100;
  return { points, now: a / 100, before, partial: !!elapsed };
}
