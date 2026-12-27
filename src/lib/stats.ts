import { calQuarter, parse, cycles, addDays, weekday } from './dates';
import type { Goal, Task, Habit, Check } from './types';
type G = Goal & { id: string }; type T = Task & { id: string };

// Бағынышты элементі болса прогресс солардан есептеледі, болмаса қолмен енгізілгені
export function progressOf(g: G, goals: G[], tasks: T[]): number {
  if (g.status === 'done') return 100;
  const kids = goals.filter((x) => x.parentId === g.id && x.level !== g.level);
  const own = tasks.filter((t) => t.goalId === g.id);
  const metric = g.target > 0 ? [Math.min(100, Math.max(0, Math.round((g.current / g.target) * 100)))] : [];
  const parts = [...kids.map((k) => progressOf(k, goals, tasks)), ...own.map((t) => (t.done ? 100 : 0)), ...metric];
  return parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : g.progress;
}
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
