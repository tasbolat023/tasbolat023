import { calQuarter, parse, cycles, addDays, weekday, isDate } from './dates';
import { sunday, weeksIn } from './goals';
import type { Goal, Task, Habit, Check } from './types';
type G = Goal & { id: string }; type T = Task & { id: string };

// Жыл — 4 тоқсан, тоқсан — 3 ай, ай — апталар бойынша есептеледі: бос кезең 0%.
// Апта мен күнде әр әрекет бір рет саналады. Бағыныштысы жоқ болса — қолмен енгізілгені.
// бірнеше межесі бар мақсаттың пайызы (lifts.ts қояды)
export const plug: { mix: (g: G) => number | null } = { mix: () => null };
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
function slotOf(g: G, k: G): string {
  if (g.level === 'year') return String(k.level === 'quarter' ? k.quarter : Math.ceil(k.month / 3));
  const end = k.level === 'week' && isDate(k.deadline) ? sunday(k.deadline) : '';
  if (g.level === 'quarter') return String(end ? +end.slice(5, 7) : k.month);
  return end || k.id;
}
function slotsOf(g: G): string[] {
  if (g.level === 'year') return ['1', '2', '3', '4'];
  if (g.level === 'quarter') return [1, 2, 3].map((i) => String((g.quarter - 1) * 3 + i));
  return weeksIn(g.year, g.month);
}
// «аз болса жақсы» мақсат (салмақ 95 → 80): бастапқы мәннен қанша жол өтілгені
export const isDown = (g: Pick<Goal, 'from' | 'target'>) => g.target > 0 && (g.from || 0) > g.target;
export function metricOf(g: Goal): number[] {
  if (!(g.target > 0)) return [];
  const part = isDown(g) ? (g.current > 0 ? (g.from! - g.current) / (g.from! - g.target) : 0) : g.current / g.target;
  return [Math.min(100, Math.max(0, Math.round(part * 100)))];
}
function raw(g: G, goals: G[], tasks: T[], zero: string): number {
  if (g.id === zero) return 0;
  if (g.status === 'done') return 100;
  const kids = goals.filter((x) => x.parentId === g.id && x.level !== g.level);
  const own = tasks.filter((t) => t.goalId === g.id).map((t) => (t.done ? 100 : 0));
  const metric = metricOf(g);
  const mix = plug.mix(g); if (mix !== null) return mix;
  // турник: тек нақты орындалған таза тартылу саналады
  if (g.plan?.startsWith('turnik') && g.target > 0) return metric[0];
  const periodic = g.level === 'year' || g.level === 'quarter' || g.level === 'month';
  let parts = [...kids.map((k) => raw(k, goals, tasks, zero)), ...own, ...metric];
  if (periodic && kids.length) {
    const slots = [...new Set([...slotsOf(g), ...kids.map((k) => slotOf(g, k))])];
    const periods = mean(slots.map((s) => { const v = kids.filter((k) => slotOf(g, k) === s).map((k) => raw(k, goals, tasks, zero)); return v.length ? mean(v) : 0; }));
    parts = [periods, ...(own.length ? [mean(own)] : []), ...metric];
  }
  return parts.length ? mean(parts) : g.progress;
}
export function progressOf(g: G, goals: G[], tasks: T[]): number {
  return Math.round(raw(g, goals, tasks, ''));
}
// бұл мақсат жоғарғы мақсатқа қанша пайыз қосып тұр
export const shareOf = (child: G, parent: G, goals: G[], tasks: T[]) => Math.round((raw(parent, goals, tasks, '') - raw(parent, goals, tasks, child.id)) * 10) / 10;
export const autoProgress = (g: G, goals: G[], tasks: T[]) => goals.some((x) => x.parentId === g.id) || tasks.some((t) => t.goalId === g.id);
export const average = (n: number[]) => (n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null);

// Кезеңге кіретін мақсаттар: сол кезеңмен қиылысатындары
export function goalsIn(goals: G[], level: G['level'], from: string, to: string) {
  return goals.filter((g) => {
    if (g.level !== level) return false;
    if (g.year < parse(from).y || g.year > parse(to).y) return false;
    if (level === 'year') return true;
    if (level === 'month') { const k = `${g.year}-${String(g.month).padStart(2, '0')}`; return k >= from.slice(0, 7) && k <= to.slice(0, 7); }
    const c = cycles(g.year)[g.quarter - 1];
    // апта/ай кезеңі тоқсандық циклмен, тоқсан кезеңі нөмірімен сәйкестендіріледі
    const span = parse(to).m - parse(from).m;
    if (span === 2) return g.quarter === calQuarter(from);
    return c.start <= to && c.end >= from;
  });
}

type H = Habit & { id: string };
// Жоспар: таңдалған апта күндері, басталған күннен бүгінге дейін. Белгіленбеген күн орындалды деп саналмайды.
export function habitStats(h: H, checks: Check[], from: string, to: string, today: string) {
  const done = new Set(checks.filter((c) => c.habitId === h.id).map((c) => c.date));
  const a = from > h.start ? from : h.start, b = to < today ? to : today;
  let planned = 0, ok = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) if (h.days.includes(weekday(d))) { planned++; if (done.has(d)) ok++; }
  return { planned, ok, pct: planned ? Math.round((ok / planned) * 100) : null };
}
